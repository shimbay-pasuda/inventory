import { auth, signOut } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Toaster } from '@/components/ui/sonner'

export const dynamic = 'force-dynamic'

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session) redirect('/login')

  return (
    <div className="flex flex-col h-full">
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-white px-4 h-12">
        <span className="font-semibold text-sm tracking-tight">Shimbay Posuda</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{session.user.email ?? ''}</span>
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/login' })
            }}
          >
            <button
              type="submit"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-150"
            >
              Выйти
            </button>
          </form>
        </div>
      </header>
      <main className="flex-1 min-h-0">{children}</main>
      <Toaster />
    </div>
  )
}
