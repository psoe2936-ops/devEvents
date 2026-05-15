import mongoose, { type HydratedDocument, type Model, Schema } from 'mongoose'

export type EventFields = {
  title: string
  slug: string
  description: string
  overview: string
  image: string
  venue: string
  location: string
  date: string
  time: string
  mode: string
  audience: string
  agenda: string[]
  organizer: string
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

type EventDocument = HydratedDocument<EventFields>
type EventModel = Model<EventFields>

const requiredTextFields = [
  'title',
  'description',
  'overview',
  'image',
  'venue',
  'location',
  'date',
  'time',
  'mode',
  'audience',
  'organizer',
] as const

const slugify = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

const normalizeDate = (value: string): string => {
  const parsedDate = new Date(value)

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error('Event date must be a valid date')
  }

  // Store dates consistently as ISO strings regardless of input format.
  return parsedDate.toISOString()
}

const normalizeTime = (value: string): string => {
  const trimmedValue = value.trim().toUpperCase()
  const twelveHourMatch = trimmedValue.match(/^(\d{1,2})(?::(\d{2}))?\s?(AM|PM)$/)
  const twentyFourHourMatch = trimmedValue.match(/^(\d{1,2}):(\d{2})$/)

  if (twelveHourMatch) {
    const [, rawHours, rawMinutes = '00', meridiem] = twelveHourMatch
    let hours = Number(rawHours)
    const minutes = Number(rawMinutes)

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      throw new Error('Event time must be a valid time')
    }

    if (meridiem === 'PM' && hours !== 12) {
      hours += 12
    }

    if (meridiem === 'AM' && hours === 12) {
      hours = 0
    }

    // Store times in HH:mm 24-hour format for predictable querying/display.
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }

  if (twentyFourHourMatch) {
    const [, rawHours, rawMinutes] = twentyFourHourMatch
    const hours = Number(rawHours)
    const minutes = Number(rawMinutes)

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      throw new Error('Event time must be a valid time')
    }

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }

  throw new Error('Event time must use HH:mm or h:mm AM/PM format')
}

const validateRequiredFields = (event: EventDocument): void => {
  for (const field of requiredTextFields) {
    if (!event[field].trim()) {
      throw new Error(`Event ${field} is required`)
    }
  }

  if (event.agenda.length === 0 || event.agenda.some((item) => !item.trim())) {
    throw new Error('Event agenda must include at least one non-empty item')
  }

  if (event.tags.length === 0 || event.tags.some((tag) => !tag.trim())) {
    throw new Error('Event tags must include at least one non-empty tag')
  }
}

const eventSchema = new Schema<EventFields>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true, trim: true },
    overview: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true },
    time: { type: String, required: true, trim: true },
    mode: { type: String, required: true, trim: true },
    audience: { type: String, required: true, trim: true },
    agenda: { type: [String], required: true },
    organizer: { type: String, required: true, trim: true },
    tags: { type: [String], required: true },
  },
  { timestamps: true },
)

eventSchema.index({ slug: 1 }, { unique: true })

eventSchema.pre('save', function eventPreSave(this: EventDocument) {
  validateRequiredFields(this)

  if (this.isModified('title')) {
    const slug = slugify(this.title)

    if (!slug) {
      throw new Error('Event title must generate a valid slug')
    }

    // Regenerate the URL slug only when the title changes.
    this.slug = slug
  }

  // Normalize date and time before persistence so reads are consistent.
  this.date = normalizeDate(this.date)
  this.time = normalizeTime(this.time)
  this.agenda = this.agenda.map((item) => item.trim())
  this.tags = this.tags.map((tag) => tag.trim())
})

export const Event =
  (mongoose.models.Event as EventModel | undefined) ?? mongoose.model<EventFields>('Event', eventSchema)
