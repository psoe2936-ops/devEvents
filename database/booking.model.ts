import mongoose, { type HydratedDocument, type Model, Schema, Types } from 'mongoose'
import type { Query } from 'mongoose'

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

const assertEventExists = async (eventId: Types.ObjectId) => {
  const eventExists = await Event.exists({ _id: eventId })

  if (!eventExists) {
    throw new Error('Booking eventId must reference an existing event')
  }
}

bookingSchema.pre('save', async function bookingPreSave(this: BookingDocument) {
  this.email = validateEmail(this.email)
  await assertEventExists(this.eventId)
})

const normalizeBookingUpdate = async (update: Record<string, unknown>) => {
  const nextUpdate = { ...update }

  if (typeof nextUpdate.email === 'string') {
    nextUpdate.email = validateEmail(nextUpdate.email)
  }

  if (nextUpdate.eventId != null) {
    await assertEventExists(nextUpdate.eventId as Types.ObjectId)
  }

  return nextUpdate
}

const applyBookingQueryUpdateValidation = async function (this: Query<unknown, BookingDocument>) {
  const update = this.getUpdate() as Record<string, unknown> | null
  if (!update) return

  if (update.$set && typeof update.$set === 'object' && !Array.isArray(update.$set)) {
    update.$set = await normalizeBookingUpdate(update.$set as Record<string, unknown>)
    return
  }

  const normalized = await normalizeBookingUpdate(update)
  this.setUpdate(normalized)
}

bookingSchema.pre('findOneAndUpdate', applyBookingQueryUpdateValidation)
bookingSchema.pre('updateOne', applyBookingQueryUpdateValidation)
bookingSchema.pre('updateMany', applyBookingQueryUpdateValidation)

export const Booking =
  (mongoose.models.Booking as BookingModel | undefined) ?? mongoose.model<BookingFields>('Booking', bookingSchema)
