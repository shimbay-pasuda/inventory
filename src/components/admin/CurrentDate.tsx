'use client'

export function CurrentDate() {
  return (
    <p className="text-sm text-gray-500 mt-0.5" suppressHydrationWarning>
      {new Date().toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}
    </p>
  )
}
