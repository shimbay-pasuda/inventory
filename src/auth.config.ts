import type { NextAuthConfig } from 'next-auth'
import type { Role } from '@prisma/client'

// Keep proxy authentication independent from the database-backed credentials provider.
export const authConfig: NextAuthConfig = {
  pages: { signIn: '/login' },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = (user as { role: Role }).role
        if (user.id) token.id = user.id
      }
      return token
    },
    session({ session, token }) {
      session.user.role = token.role as Role
      session.user.id = (token.sub ?? token.id) as string
      return session
    },
  },
  providers: [],
}
