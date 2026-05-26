import { connectToDatabase } from "@/lib/mongodb";
import {
  BoundaryMismatchError,
  EmptyMultipartBodyError,
  parseMultipartRequest,
} from "@/lib/parse-multipart";
import {
  readBodyWithLimit,
  RequestBodyTooLargeError,
} from "@/lib/read-body-with-limit";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { Event } from "@/database/event.model";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

type EventRequestBody = Record<string, unknown>;

const isObjectBody = (value: unknown): value is EventRequestBody =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (isObjectBody(error)) {
    const message = error.message ?? error.error;
    if (typeof message === "string") return message;
    return JSON.stringify(error);
  }

  return "Unknown error";
};

const parseTextBody = (text: string): EventRequestBody | null => {
  try {
    const jsonBody: unknown = JSON.parse(text);
    return isObjectBody(jsonBody) ? jsonBody : null;
  } catch {
    const params = new URLSearchParams(text);
    const entries = Array.from(params.entries());

    return entries.length > 0 ? Object.fromEntries(entries) : null;
  }
};

const parseArrayFields = (body: EventRequestBody): boolean => {
  try {
    if (typeof body.agenda === "string") body.agenda = JSON.parse(body.agenda);
    if (typeof body.tags === "string") body.tags = JSON.parse(body.tags);
  } catch {
    return false;
  }

  return Array.isArray(body.agenda) && Array.isArray(body.tags);
};

const ensureImageUrl = (body: EventRequestBody): boolean => {
  if (typeof body.image !== "string") return false;

  const image = body.image.trim();
  if (!image) return false;

  body.image = image;
  return true;
};

const uploadToCloudinary = (buffer: Buffer): Promise<{ secure_url: string }> =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ resource_type: "image", folder: "DevEvent" }, (error, result) => {
        if (error) return reject(new Error(getErrorMessage(error)));
        if (!result?.secure_url) return reject(new Error("Cloudinary upload failed"));
        resolve(result as { secure_url: string });
      })
      .end(buffer);
  });

const bodyTooLargeResponse = () =>
  NextResponse.json({ message: "Request body is too large" }, { status: 413 });

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const contentType = request.headers.get("content-type") || "";
    let body: EventRequestBody;

    if (contentType.includes("application/json")) {
      let jsonBody: unknown;

      try {
        const rawBody = await readBodyWithLimit(request);
        jsonBody = JSON.parse(rawBody.toString("utf8"));
      } catch (error) {
        if (error instanceof RequestBodyTooLargeError) {
          return bodyTooLargeResponse();
        }

        return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
      }

      if (!isObjectBody(jsonBody)) {
        return NextResponse.json(
          { message: "Event payload must be a JSON object" },
          { status: 400 }
        );
      }

      body = jsonBody;

      if (!parseArrayFields(body)) {
        return NextResponse.json(
          { message: "Agenda and tags must be valid JSON arrays" },
          { status: 400 }
        );
      }
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      let parsedBody: EventRequestBody | null;

      try {
        const rawBody = await readBodyWithLimit(request);
        parsedBody = parseTextBody(rawBody.toString("utf8"));
      } catch (error) {
        if (error instanceof RequestBodyTooLargeError) {
          return bodyTooLargeResponse();
        }

        throw error;
      }

      if (!parsedBody) {
        return NextResponse.json(
          { message: "Invalid form data. Check your form fields." },
          { status: 400 }
        );
      }

      body = parsedBody;

      if (!parseArrayFields(body)) {
        return NextResponse.json(
          { message: "Agenda and tags must be valid JSON arrays" },
          { status: 400 }
        );
      }

      if (!ensureImageUrl(body)) {
        return NextResponse.json(
          { message: "Image URL is required for URL-encoded forms" },
          { status: 400 }
        );
      }
    } else if (contentType.includes("multipart/form-data")) {
      const isMultipart = contentType.includes("multipart/form-data");

      if (isMultipart && !contentType.includes("boundary=")) {
        let parsedBody: EventRequestBody | null;

        try {
          const rawBody = await readBodyWithLimit(request);
          parsedBody = parseTextBody(rawBody.toString("utf8"));
        } catch (error) {
          if (error instanceof RequestBodyTooLargeError) {
            return bodyTooLargeResponse();
          }

          throw error;
        }

        if (!parsedBody) {
          return NextResponse.json(
            { message: "Invalid multipart form data. Remove the manual Content-Type header so HTTPie can add the required boundary." },
            { status: 400 }
          );
        }

        body = parsedBody;

        if (!parseArrayFields(body)) {
          return NextResponse.json(
            { message: "Agenda and tags must be valid JSON arrays" },
            { status: 400 }
          );
        }

        if (!ensureImageUrl(body)) {
          return NextResponse.json(
            { message: "Image URL is required when multipart boundary is missing" },
            { status: 400 }
          );
        }
      } else {
        let parsed: Awaited<ReturnType<typeof parseMultipartRequest>>;

        try {
          const rawBody = await readBodyWithLimit(request);
          parsed = await parseMultipartRequest(contentType, rawBody);
        } catch (error) {
          if (error instanceof RequestBodyTooLargeError) {
            return bodyTooLargeResponse();
          }

          if (error instanceof EmptyMultipartBodyError) {
            return NextResponse.json(
              {
                message: "Multipart request body is empty.",
                hint:
                  "In HTTPie Desktop: Body → Multipart (not JSON), add all fields, choose a file for image (filename must show), and remove any manual Content-Type header.",
              },
              { status: 400 }
            );
          }

          if (error instanceof BoundaryMismatchError) {
            return NextResponse.json(
              {
                message: "Multipart boundary in Content-Type does not match the request body.",
                hint:
                  "In HTTPie: open the Headers tab and DELETE the Content-Type row, then resend. HTTPie must generate multipart/form-data and the boundary automatically.",
              },
              { status: 400 }
            );
          }

          const detail = getErrorMessage(error);
          const malformedPart = detail.toLowerCase().includes("malformed part header");

          return NextResponse.json(
            {
              message: "Invalid form data. Check your form fields and file upload.",
              hint: malformedPart
                ? "HTTPie sent broken multipart data. Fix: (1) Headers → delete Content-Type, (2) Body → Multipart, (3) re-add every field, (4) image must be type File with a chosen file. Or use Body → JSON with an image URL (recommended)."
                : "Use Body → Multipart in HTTPie, pick a real image file, or send JSON with an image URL instead.",
              detail,
            },
            { status: 400 }
          );
        }

        body = parsed.body;

        if (!parseArrayFields(body)) {
          return NextResponse.json(
            { message: "Agenda and tags must be valid JSON arrays" },
            { status: 400 }
          );
        }

        if (parsed.imageBuffer) {
          const uploadResult = await uploadToCloudinary(parsed.imageBuffer);
          body.image = uploadResult.secure_url;
        } else if (!ensureImageUrl(body)) {
          return NextResponse.json(
            { message: "Image file or image URL is required" },
            { status: 400 }
          );
        }
      }
    } else {
      return NextResponse.json(
        { message: "Content-Type must be application/json, multipart/form-data, or application/x-www-form-urlencoded" },
        { status: 415 }
      );
    }

    const createdEvent = await Event.create(body);
    revalidateTag("events", "hours");

    return NextResponse.json(
      { message: "Event created successfully", event: createdEvent },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json(
      {
        message: "Event Creation Failed",
        error: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    await connectToDatabase();

    const events = await Event.find().sort({ createdAt: -1 });

    return NextResponse.json(
      { message: "Events fetched successfully", events },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        message: "Event fetching failed",
        error: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
