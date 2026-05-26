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

export type EventDetailsData = EventCardData & {
  _id: string;
  description: string;
  overview: string;
  mode: string;
  agenda: string[];
  audience: string;
  tags: string[];
  organizer: string;
};

export async function getEventBySlug(slug: string): Promise<EventDetailsData | null> {
  await connectToDatabase();

  const event = await Event.findOne({ slug: slug.trim().toLowerCase() }).lean();

  if (!event) {
    return null;
  }

  return {
    _id: String(event._id),
    slug: event.slug,
    title: event.title,
    description: event.description,
    overview: event.overview,
    image: event.image,
    location: event.location,
    date: event.date,
    time: event.time,
    mode: event.mode,
    agenda: event.agenda,
    audience: event.audience,
    tags: event.tags,
    organizer: event.organizer,
  };
}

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
