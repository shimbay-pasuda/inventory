import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Shimbay Posuda',
  description: 'Inventory management system',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ru" className="h-full">
      <body className="h-full bg-gray-50">{children}</body>
    </html>
  )
}
