export default function SellerLoading() {
  return (
    <div className="flex flex-col h-full animate-pulse">
      <div className="p-4 border-b space-y-3">
        <div className="h-5 w-24 bg-gray-200 rounded" />
        <div className="h-16 bg-gray-100 rounded-xl" />
        <div className="flex gap-3">
          <div className="flex-1 h-10 bg-gray-200 rounded-full" />
          <div className="flex-1 h-10 bg-gray-200 rounded-full" />
        </div>
        <div className="h-12 bg-gray-200 rounded-xl" />
      </div>
      <div className="flex-1 p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl ring-1 ring-gray-200 p-4 space-y-2">
            <div className="h-4 w-20 bg-gray-200 rounded" />
            <div className="h-5 w-16 bg-gray-200 rounded" />
            <div className="h-8 w-8 bg-gray-200 rounded-full ml-auto" />
          </div>
        ))}
      </div>
    </div>
  )
}
