import { auth, signOut } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { AdminNav } from '@/components/admin/AdminNav'
import { LogOut } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') redirect('/login')

  return (
    <div className="flex h-full min-h-screen">
      <aside className="w-56 shrink-0 flex flex-col bg-white border-r border-gray-200">
        <div className="px-5 py-5 border-b border-gray-100">
          <span className="text-sm font-semibold text-gray-900 leading-tight block">
            Shimbay Posuda
          </span>
          <span className="text-xs text-gray-400">Admin Panel</span>
        </div>

        <AdminNav />

        <div className="px-3 py-4 border-t border-gray-100">
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/login' })
            }}
          >
            <button
              type="submit"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors"
            >
              <LogOut className="size-4 shrink-0" />
              Выйти
            </button>
          </form>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 flex items-center justify-between px-6 bg-white border-b border-gray-200">
          <span className="text-sm font-medium text-gray-900">
            Shimbay Posuda — Admin
          </span>
          <span className="text-xs text-gray-400">{session.user.email}</span>
        </header>

        <main className="flex-1 p-6 bg-gray-50">{children}</main>
      </div>
    </div>
  )
}
