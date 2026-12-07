import { DebtsContent } from '@/components/debts/DebtsContent'

export default function DebtsPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold text-gray-900">Долги</h1>
      <DebtsContent />
    </div>
  )
}
