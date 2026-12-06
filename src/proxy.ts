import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { authConfig } from '@/auth.config'

function isMutatingMethod(method: string) {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
}

const { auth } = NextAuth(authConfig)

export default auth((req: NextRequest & { auth: unknown }) => {
  const { pathname } = req.nextUrl

  if (pathname.startsWith('/api/') && !pathname.startsWith('/api/auth')) {
    if (!isMutatingMethod(req.method)) return NextResponse.next()

    // Use the app's own origin — works on localhost, Vercel, any domain
    const appOrigin = req.nextUrl.origin
    const requestOrigin = req.headers.get('origin')
    let requestOriginValue: string | null = null
    try {
      requestOriginValue = requestOrigin ? new URL(requestOrigin).origin : null
    } catch {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (requestOriginValue && requestOriginValue !== appOrigin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.next()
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
