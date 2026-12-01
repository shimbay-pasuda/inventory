import { AdminNav } from '@/components/admin/AdminNav'
import { AdminHeader } from '@/components/admin/AdminHeader'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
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
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 flex items-center justify-between px-6 bg-white border-b border-gray-200">
          <span className="text-sm font-medium text-gray-900">Admin</span>
          <AdminHeader />
        </header>

        <main className="flex-1 p-6 bg-gray-50">{children}</main>
      </div>
    </div>
  )
}
