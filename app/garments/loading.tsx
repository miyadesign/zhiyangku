export default function GarmentsLoading() {
  return <main className="mx-auto min-h-screen max-w-6xl space-y-6 p-4 sm:p-6" aria-label="正在打开我的成衣">
    <div className="h-9 w-48 animate-pulse rounded-lg bg-muted" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => <div key={index} className="overflow-hidden rounded-xl border border-border"><div className="aspect-[4/3] animate-pulse bg-muted" /><div className="space-y-3 p-4"><div className="h-4 w-2/3 animate-pulse rounded bg-muted" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted" /></div></div>)}
    </div>
  </main>
}
