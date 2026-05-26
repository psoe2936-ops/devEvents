import BookEvent from '@/components/BookEvent';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getSimilarEventsBySlug } from '@/lib/actions/event.action';
import { getBookingCountByEventId } from '@/lib/bookings';
import EventCard from '@/components/EventCard';

type EventDetails = {
  _id: string;
  description: string;
  image: string;
  overview: string;
  title: string;
  date: string;
  time: string;
  location: string;
  mode: string;
  agenda: string[];
  audience: string;
  tags: string[];
  organizer: string;
};

const requiredEventFields = [
  'description',
  'image',
  'overview',
  'title',
  'date',
  'time',
  'location',
  'mode',
  'audience',
  'organizer',
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isEventDetails = (value: unknown): value is EventDetails => {
  if (!isRecord(value)) return false;

  return (
    typeof value._id === 'string' &&
    requiredEventFields.every((field) => typeof value[field] === 'string' && value[field].trim().length > 0) &&
    isStringArray(value.agenda) &&
    isStringArray(value.tags)
  );
};

const fetchEventDetails = async (slug: string): Promise<EventDetails | null> => {
  try {
    const response = await fetch(`/api/events/${slug}`, { cache: 'no-store' });

    if (!response.ok) {
      console.error(`Failed to fetch event "${slug}": ${response.status} ${response.statusText}`);
      return null;
    }

    const data: unknown = await response.json();

    if (!isRecord(data) || !isEventDetails(data.event)) {
      console.error(`Invalid event response for slug "${slug}"`);
      return null;
    }

    return data.event;
  } catch (error) {
    console.error(`Unexpected error fetching event "${slug}":`, error);
    return null;
  }
};

const normalizeAgenda = (agenda: string[] = []): string[] => {
  if (agenda.length === 1) {
    try {
      const parsedAgenda: unknown = JSON.parse(agenda[0]);

      if (Array.isArray(parsedAgenda) && parsedAgenda.every((item) => typeof item === 'string')) {
        return parsedAgenda;
      }
    } catch {
      // Agenda is already stored as plain text items.
    }
  }

  return agenda;
};

const EventDetailItem = ({icon,alt,label} : {icon:string,alt:string, label: string}) => (

  <div className='flex flex-row gap-2 items-center'>

     <Image src={icon} alt={alt} width={14} height={14} />
     <p>{label}</p>

  </div>
);

const EventAgenda = ({agendaItems} : {agendaItems:string[]}) => (
   
  <div className='agenda'>
   <h2>Event Agenda</h2>

   <ul>
    {agendaItems.map((item) => (

      <li key={item}> 
      {item}
      </li>
    ))}
   </ul>

  </div>


);

const EventTags=  ({tags} : {tags:string[]}) => (
  <div className='flex flex-row gap-1.5  flex-wrap'>
    {tags.map((tag) => (
       <div className='pill' key={tag}>
          {tag}
       </div>
    ))}
  </div>
);


const EventDetailsContent = async ({params} : {params: Promise<{slug:string}>}) => {


  const {slug} = await params;
  const event = await fetchEventDetails(slug);

  if(!event) {
    return notFound();
  }

  const bookings = await getBookingCountByEventId(event._id);

  const similarEvents = await getSimilarEventsBySlug(slug);

  const {description ,image ,overview ,title ,date ,time ,location , mode ,agenda , audience ,organizer} = event;



  return (
    <section id='event'>
      <div className='header'>

       <h1>Event Details: <br/> {title}</h1>
        <p>{description}</p>
      </div>

<div className='details'>
  {/*left side - Event Content */}
  <div className='content'>

    <Image src={image} alt={title} width={800} height={500} className='banner' />
    
    <section className='overview'>
      <h2>Overview</h2>
      <p>{overview}</p>

    </section>

   <section className='flex-col-gap-2'>
      <h2>Event Details</h2>

      <EventDetailItem icon='/icons/calendar.svg' alt='event date' label={date} />
      <EventDetailItem icon='/icons/clock.svg' alt='time' label={time} />
      <EventDetailItem icon='/icons/pin.svg' alt='location' label={location} />
      <EventDetailItem icon='/icons/mode.svg' alt='mode' label={mode} />
      <EventDetailItem icon='/icons/audience.svg' alt='audience' label={audience} />
      
    </section>

    <EventAgenda agendaItems={normalizeAgenda(agenda)} />

    <section className='flex-col-gap-2'>
         <h2>About the Organizer</h2>
         <p>{organizer}</p>
    </section>

    <EventTags tags={event.tags} />

  </div>

  {/*right side  - Booking Form */}


<aside className='booking'>
     <div className='signup-card'>
        <h2>Book Your Spot</h2>
        {bookings > 0 ? (
          <p className='text-sm'>
            Join {bookings} people who have already booked their spot!
          </p>
        ) : null}
        <BookEvent eventId={event._id} />
     </div>
</aside>

</div>

<div className='flex w-full flex-col gap-4 pt-20'>
  
  <h2>Similar Events</h2>
  <div className='events'>
       {similarEvents.length > 0 && similarEvents.map((event) => (
          <EventCard
            key={event.slug}
            title={event.title}
            image={event.image}
            slug={event.slug}
            location={event.location}
            date={event.date}
            time={event.time}
          />
       ))}
     
  </div>

</div>
        
    </section>
  )
}

const EventDetailsPage = ({ params }: { params: Promise<{ slug: string }> }) => (
  <Suspense fallback={<p className="text-center mt-10">Loading event...</p>}>
    <EventDetailsContent params={params} />
  </Suspense>
);

export default EventDetailsPage;
