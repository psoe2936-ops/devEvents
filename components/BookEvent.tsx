'use client';

import { FormEvent, useState } from 'react';

const BookEvent = () => {
  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setTimeout(() => {
    setSubmitted(true);
  }, 1000);
  };

  return (
    <div id='book-event'>
      {submitted ? (
        <p className='text-sm'>Thank you for signing up!</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor='email'>Email Address</label>
            <input
              id='email'
              type='email'
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder='Enter your email address'
              required
            />
          </div>

          <button type='submit' className="button-submit">Submit</button>
        </form>
      )}
    </div>
  );
};

export default BookEvent;
