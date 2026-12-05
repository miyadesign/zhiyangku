export default function GarmentDetailLoading() {
  return <main className="mx-auto min-h-screen max-w-5xl space-y-6 p-4 sm:p-6" aria-label="正在打开成衣详情">
    <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="aspect-[4/3] animate-pulse rounded-xl bg-muted" />
      <div className="space-y-5 rounded-xl border border-border p-5">
        {Array.from({ length: 5 }, (_, index) => <div key={index} className="space-y-2"><div className="h-3 w-20 animate-pulse rounded bg-muted" /><div className="h-5 w-32 animate-pulse rounded bg-muted" /></div>)}
      </div>
    </div>
  </main>
}
