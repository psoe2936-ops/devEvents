import Explorebtn from "@/components/Explorebtn";
import EventCard from "@/components/EventCard";
import { events } from "@/lib/constants";

export default function Page() {
    return (
        <section>
            <h1 className='text-center'>The Hub for Every Dev <br />Event You Can&apos;t Miss.</h1>
            <p className='text-center mt-5'>Hackathons, Meetups, and Conferences, All in One Page</p>
            <Explorebtn />

            <div className='mt-20 space-y-7' id='events'>
                <h3>Featured Events</h3>

                <ul className='events list-none'>
                    {events.map((event) => (
                        <li key={event.slug}>
                            <EventCard {...event} />
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    )
}
