import type { NextRequest } from "next/server";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super("REQUEST_BODY_TOO_LARGE");
    this.name = "RequestBodyTooLargeError";
  }
}

export async function readBodyWithLimit(
  request: NextRequest,
  maxBytes: number = MAX_UPLOAD_BYTES
): Promise<Buffer> {
  if (!request.body) {
    return Buffer.alloc(0);
  }

  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new RequestBodyTooLargeError();
    }

    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks);
}
