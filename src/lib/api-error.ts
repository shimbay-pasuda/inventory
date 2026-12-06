import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function apiError(
  message: string,
  status: number,
  detail?: unknown
): NextResponse {
  if (status >= 500) {
    const correlationId = randomUUID()
    console.error(`[${correlationId}]`, detail ?? message)
    return NextResponse.json({ error: 'Internal server error', correlationId }, { status })
  }
  return NextResponse.json({ error: message }, { status })
}

export async function withErrorHandler(
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handler()
  } catch (err) {
    if (err instanceof ApiError) {
      return apiError(err.message, err.status)
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      err.code === 'P2034'
    ) {
      return apiError('Concurrent update. Please retry the request.', 409)
    }

    return apiError('Internal server error', 500, err)
  }
}
