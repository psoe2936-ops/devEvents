import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose'

import { Event } from './event.model'

export type BookingFields = {
  eventId: Types.ObjectId
  email: string
  createdAt: Date
  updatedAt: Date
}

type BookingDocument = HydratedDocument<BookingFields>
type BookingModel = Model<BookingFields>

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const validateEmail = (email: string): string => {
  const normalizedEmail = email.trim().toLowerCase()

  if (!emailPattern.test(normalizedEmail)) {
    throw new Error('Booking email must be a valid email address')
  }

  return normalizedEmail
}

const bookingSchema = new Schema<BookingFields>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: emailPattern,
    },
  },
  { timestamps: true },
)

// Speed up event-level booking lookups.
bookingSchema.index({ eventId: 1 })

bookingSchema.pre('save', async function bookingPreSave(this: BookingDocument) {
  this.email = validateEmail(this.email)

  // Ensure bookings cannot point at missing events.
  const eventExists = await Event.exists({ _id: this.eventId })

  if (!eventExists) {
    throw new Error('Booking eventId must reference an existing event')
  }
})

export const Booking =
  (mongoose.models.Booking as BookingModel | undefined) ?? mongoose.model<BookingFields>('Booking', bookingSchema)
