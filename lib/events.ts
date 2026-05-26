import { Event } from "@/database/event.model";
import { connectToDatabase } from "@/lib/mongodb";
import { cacheLife, cacheTag } from "next/cache";

export type EventCardData = {
  title: string;
  image: string;
  slug: string;
  location: string;
  date: string;
  time: string;
};

export async function getCachedEvents(): Promise<EventCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("events");

  await connectToDatabase();

  const events = await Event.find()
    .sort({ createdAt: -1 })
    .select("title image slug location date time")
    .lean();

  return events.map((event) => ({
    title: event.title,
    image: event.image,
    slug: event.slug,
    location: event.location,
    date: event.date,
    time: event.time,
  }));
}
