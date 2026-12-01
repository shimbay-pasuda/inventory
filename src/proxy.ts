import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { authConfig } from '@/auth.config'

const ALLOWED_ORIGIN = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'

function isMutatingMethod(method: string) {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
}

const { auth } = NextAuth(authConfig)

export default auth((req: NextRequest & { auth: unknown }) => {
  const { pathname } = req.nextUrl

  // CSRF: reject cross-origin mutating API requests
  if (pathname.startsWith('/api/') && !pathname.startsWith('/api/auth') && isMutatingMethod(req.method)) {
    const requestOrigin = req.headers.get('origin')
    if (requestOrigin && requestOrigin !== ALLOWED_ORIGIN) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  const isLoggedIn = !!(req as { auth?: unknown }).auth
  const role = (req as { auth?: { user?: { role?: string } } }).auth?.user?.role

  if (!isLoggedIn) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  if (pathname.startsWith('/admin') && role !== 'ADMIN') {
    return NextResponse.redirect(new URL('/sell', req.url))
  }

  // Only SELLER can access /sell — admin stays in /admin
  if (pathname.startsWith('/sell') && role !== 'SELLER') {
    return NextResponse.redirect(new URL('/admin/dashboard', req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ['/((?!api/auth|_next/static|_next/image|login|favicon.ico).*)'],
}
