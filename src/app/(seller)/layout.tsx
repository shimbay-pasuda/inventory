import { Toaster } from '@/components/ui/sonner'
import { SellerHeader } from '@/components/sell/SellerHeader'

export default function SellerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col h-full">
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-white px-4 h-12">
        <span className="font-semibold text-sm tracking-tight">Shimbay Posuda</span>
        <SellerHeader />
      </header>
      <main className="flex-1 min-h-0">{children}</main>
      <Toaster />
    </div>
  )
}
