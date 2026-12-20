import { NextRequest, NextResponse } from 'next/server'
import { createSign } from 'crypto'

export async function POST(req: NextRequest) {
  const { hash } = await req.json() as { hash: string }
  if (!hash) return NextResponse.json({ signature: '' })

  const privateKey = process.env.QZ_PRIVATE_KEY
  if (!privateKey) return NextResponse.json({ signature: '' })

  try {
    const sign = createSign('SHA512')
    sign.update(hash)
    const signature = sign.sign(privateKey.replace(/\\n/g, '\n'), 'base64')
    return NextResponse.json({ signature })
  } catch {
    return NextResponse.json({ signature: '' })
  }
}
