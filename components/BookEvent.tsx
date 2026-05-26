'use client';

import { FormEvent, useState } from 'react';

type BookEventProps = {
  eventId: string;
};

const BookEvent = ({ eventId }: BookEventProps) => {
  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, email }),
      });

      const data: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Booking failed');
      }

      setSubmitted(true);
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'Booking failed';
      console.error('Booking submission failed:', submitError);
      setError(message);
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
