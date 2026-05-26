import { Booking } from "@/database/booking.model";
import { connectToDatabase } from "@/lib/mongodb";
import { Types } from "mongoose";

export async function getBookingCountByEventId(eventId: string): Promise<number> {
  if (!Types.ObjectId.isValid(eventId)) {
    return 0;
  }

  await connectToDatabase();
  return Booking.countDocuments({ eventId });
}
