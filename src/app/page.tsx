export const instant = false

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const session = await auth()

  if (!session) redirect('/login')
  if (session.user.role === 'ADMIN') redirect('/admin/dashboard')
  redirect('/sell')
}
