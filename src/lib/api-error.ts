import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'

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
    return apiError('Internal server error', 500, err)
  }
}
