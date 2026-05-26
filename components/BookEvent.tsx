'use client';

import { createBooking } from '@/lib/actions/booking.action';
import { FormEvent, useState } from 'react';
import { usePostHog } from 'posthog-js/react';

type BookEventProps = {
  eventId: string;
  slug: string;
};

const BookEvent = ({ eventId, slug }: BookEventProps) => {
  const posthog = usePostHog();
  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError('');

    try {
      const result = await createBooking({ eventId, slug, email });

      if (result.success) {
        setSubmitted(true);
        posthog?.capture('event_booked', { eventId, slug });
      }
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'Booking failed';
      console.error('Booking submission failed:', submitError);
      setError(message);
      posthog?.captureException(submitError);
    } finally {
      setPending(false);
    }
  };

  return (
    <div id="book-event">
      {submitted ? (
        <p className="text-sm">Thank you for signing up!</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(inputEvent) => setEmail(inputEvent.target.value)}
              placeholder="Enter your email address"
              required
              disabled={pending}
            />
          </div>

          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          <button type="submit" className="button-submit" disabled={pending}>
            {pending ? 'Submitting...' : 'Submit'}
          </button>
        </form>
      )}
    </div>
  );
};

export default BookEvent;
