'use client'

import { useSession, signOut } from 'next-auth/react'
import { LogOut } from 'lucide-react'

export function AdminHeader() {
  const { data: session } = useSession()

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-gray-500">{session?.user?.email}</span>
      <button
        onClick={() => signOut({ callbackUrl: '/login' })}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <LogOut className="size-4" />
        Выйти
      </button>
    </div>
  )
}
