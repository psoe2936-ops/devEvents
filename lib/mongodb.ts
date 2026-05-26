import mongoose, { type Mongoose } from 'mongoose'

const MONGODB_URI: string = process.env.MONGODB_URI ?? process.env.MONGODB_URL ?? ''

type MongooseCache = {
  conn: Mongoose | null
  promise: Promise<Mongoose> | null
}

declare global {
  // Keep the cached connection across hot reloads in development.
  var mongooseCache: MongooseCache | undefined
}

const cached: MongooseCache = globalThis.mongooseCache ?? {
  conn: null,
  promise: null,
}

if (!globalThis.mongooseCache) {
  globalThis.mongooseCache = cached
}

export async function connectToDatabase(): Promise<Mongoose> {
  if (!MONGODB_URI) {
    throw new Error('Please define MONGODB_URI or MONGODB_URL in .env.local')
  }

  if (cached.conn) {
    return cached.conn
  }

  if (!cached.promise) {
    // Store the in-flight promise so concurrent requests share one connection.
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    })
  }

  try {
    cached.conn = await cached.promise
  } catch (error) {
    cached.promise = null
    cached.conn = null

    throw error
  }

  return cached.conn
}
