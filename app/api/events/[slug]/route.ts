import { Event } from "@/database/event.model";
import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = {
  params: Promise<{
    slug?: string;
  }>;
};

type ErrorResponse = {
  message: string;
  error?: string;
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;

  return "Unexpected server error";
};

const jsonError = (message: string, status: number, error?: string) =>
  NextResponse.json<ErrorResponse>(
    { message, ...(error ? { error } : {}) },
    { status }
  );

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const normalizedSlug = slug?.trim().toLowerCase();

    if (!normalizedSlug) {
      return jsonError("Event slug is required", 400);
    }

    if (!slugPattern.test(normalizedSlug)) {
      return jsonError("Event slug is invalid", 400);
    }

    await connectToDatabase();

    // Query by the indexed slug and return a plain object for API serialization.
    const event = await Event.findOne({ slug: normalizedSlug }).lean();

    if (!event) {
      return jsonError("Event not found", 404);
    }

    return NextResponse.json(
      { message: "Event fetched successfully", event },
      { status: 200 }
    );
  } catch (error) { 
    return jsonError("Event fetching failed", 500, getErrorMessage(error));
  }
}
