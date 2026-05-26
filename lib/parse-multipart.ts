import Busboy from "busboy";
import formidable from "formidable";
import { existsSync } from "node:fs";
import { readFile, unlink } from "node:fs/promises";
import { IncomingMessage } from "http";
import { Readable } from "stream";
import { MAX_UPLOAD_BYTES } from "@/lib/read-body-with-limit";

export type ParsedMultipart = {
  fields: Record<string, string>;
  files: Record<string, Buffer>;
};

export class EmptyMultipartBodyError extends Error {
  constructor() {
    super("EMPTY_BODY");
    this.name = "EmptyMultipartBodyError";
  }
}

export class BoundaryMismatchError extends Error {
  constructor() {
    super("BOUNDARY_MISMATCH");
    this.name = "BoundaryMismatchError";
  }
}

const extractBoundary = (contentType: string): string | null => {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  return match?.[1] ?? match?.[2]?.trim() ?? null;
};

const normalizeContentType = (contentType: string): string =>
  contentType.replace(/boundary="([^"]+)"/gi, "boundary=$1");

const assertBoundaryInBody = (contentType: string, rawBody: Buffer): void => {
  const boundary = extractBoundary(contentType);
  if (!boundary) return;

  const marker = Buffer.from(`--${boundary}`);
  if (!rawBody.includes(marker)) {
    throw new BoundaryMismatchError();
  }
};

const toPayload = (
  fields: Record<string, string>,
  files: Record<string, Buffer>
): MultipartEventPayload => {
  const body: Record<string, unknown> = { ...fields };
  const imageBuffer = files.image?.length ? files.image : null;

  if (!imageBuffer && typeof fields.image === "string" && fields.image.trim()) {
    body.image = fields.image.trim();
  }

  return { body, imageBuffer };
};

export const parseMultipartWithBusboy = (
  contentType: string,
  rawBody: Buffer
): Promise<ParsedMultipart> =>
  new Promise((resolve, reject) => {
    const fields: Record<string, string> = {};
    const files: Record<string, Buffer> = {};

    const busboy = Busboy({
      headers: { "content-type": contentType },
      limits: {
        fileSize: MAX_UPLOAD_BYTES,
        files: 1,
        fields: 32,
        parts: 40,
      },
    });

    busboy.on("field", (name, value) => {
      fields[name] = value;
    });

    busboy.on("file", (name, file) => {
      const chunks: Buffer[] = [];
      file.on("data", (chunk: Buffer) => chunks.push(chunk));
      file.on("end", () => {
        files[name] = Buffer.concat(chunks);
      });
    });

    busboy.on("finish", () => resolve({ fields, files }));
    busboy.on("error", reject);

    Readable.from(rawBody).pipe(busboy);
  });

export const parseMultipartWithFormidable = (
  contentType: string,
  rawBody: Buffer
): Promise<ParsedMultipart> =>
  new Promise((resolve, reject) => {
    const fields: Record<string, string> = {};
    const files: Record<string, Buffer> = {};

    const stream = Readable.from(rawBody) as Readable & {
      headers?: Record<string, string>;
    };
    stream.headers = {
      "content-type": contentType,
      "content-length": String(rawBody.length),
    };

    const form = formidable({ multiples: false });

    form.parse(stream as IncomingMessage, (error, parsedFields, parsedFiles) => {
      if (error) {
        reject(error);
        return;
      }

      void (async () => {
        try {
          for (const [name, value] of Object.entries(parsedFields)) {
            if (Array.isArray(value)) {
              fields[name] = value[0] ?? "";
            } else if (typeof value === "string") {
              fields[name] = value;
            }
          }

          for (const [name, file] of Object.entries(parsedFiles)) {
            const entry = Array.isArray(file) ? file[0] : file;
            if (!entry) continue;

            const filepath = "filepath" in entry ? entry.filepath : undefined;
            if (!filepath) continue;

            try {
              files[name] = await readFile(filepath);
            } catch (readError) {
              reject(readError);
              return;
            } finally {
              if (existsSync(filepath)) {
                try {
                  await unlink(filepath);
                } catch {
                  // Best-effort temp file cleanup.
                }
              }
            }
          }

          resolve({ fields, files });
        } catch (processingError) {
          reject(processingError);
        }
      })();
    });
  });

export type MultipartEventPayload = {
  body: Record<string, unknown>;
  imageBuffer: Buffer | null;
};

export const parseMultipartRequest = async (
  contentType: string,
  rawBody: Buffer
): Promise<MultipartEventPayload> => {
  if (rawBody.length === 0) {
    throw new EmptyMultipartBodyError();
  }

  const normalizedContentType = normalizeContentType(contentType);
  assertBoundaryInBody(normalizedContentType, rawBody);

  try {
    const formData = await new Request("http://localhost", {
      method: "POST",
      headers: { "content-type": normalizedContentType },
      body: new Uint8Array(rawBody),
    }).formData();

    const body: Record<string, unknown> = Object.fromEntries(formData.entries());
    const image = formData.get("image");
    let imageBuffer: Buffer | null = null;

    if (image instanceof File && image.size > 0) {
      imageBuffer = Buffer.from(await image.arrayBuffer());
    } else if (typeof image === "string" && image.trim()) {
      body.image = image.trim();
    }

    return { body, imageBuffer };
  } catch {
    // Fall through to alternative parsers (HTTPie often needs these).
  }

  try {
    const parsed = await parseMultipartWithBusboy(normalizedContentType, rawBody);
    return toPayload(parsed.fields, parsed.files);
  } catch {
    // Fall through to formidable.
  }

  const parsed = await parseMultipartWithFormidable(normalizedContentType, rawBody);
  return toPayload(parsed.fields, parsed.files);
};
