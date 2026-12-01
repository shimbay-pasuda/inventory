export const instant = false

import { connection } from 'next/server'
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  await connection()

  const session = await auth()

  if (!session) redirect('/login')
  if (session.user.role === 'ADMIN') redirect('/admin/dashboard')
  redirect('/sell')
}
