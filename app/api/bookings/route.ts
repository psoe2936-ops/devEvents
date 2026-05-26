import { Booking } from "@/database/booking.model";
import { connectToDatabase } from "@/lib/mongodb";
import { readBodyWithLimit, RequestBodyTooLargeError } from "@/lib/read-body-with-limit";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";

type BookingRequestBody = {
  eventId?: unknown;
  email?: unknown;
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Unexpected server error";

export async function POST(request: NextRequest) {
  try {
    let body: BookingRequestBody;

    try {
      const rawBody = await readBodyWithLimit(request, 16 * 1024);
      body = JSON.parse(rawBody.toString("utf8")) as BookingRequestBody;
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json({ message: "Request body is too large" }, { status: 413 });
      }

      return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    if (typeof body.eventId !== "string" || !Types.ObjectId.isValid(body.eventId)) {
      return NextResponse.json({ message: "A valid eventId is required" }, { status: 400 });
    }

    if (typeof body.email !== "string" || !body.email.trim()) {
      return NextResponse.json({ message: "A valid email is required" }, { status: 400 });
    }

    await connectToDatabase();

    const booking = await Booking.create({
      eventId: body.eventId,
      email: body.email,
    });

    return NextResponse.json(
      { message: "Booking created successfully", booking },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { message: "Booking failed", error: getErrorMessage(error) },
      { status: 500 }
    );
  }
}
