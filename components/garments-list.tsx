"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Search, Shirt } from "lucide-react"
import { GarmentCreateDialog } from "@/components/garment-create-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { fileSrc } from "@/lib/gallery-types"
import type { Garment } from "@/lib/garments"

export function GarmentsList({ autoOpenCreate = false, initialPatternId }: { autoOpenCreate?: boolean; initialPatternId?: number }) {
  const [garments, setGarments] = useState<Garment[]>([])
  const [admin, setAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  async function load() {
    setLoading(true)
    setError("")
    try {
      const response = await fetch("/api/garments", { cache: "no-store" })
      const data = await response.json() as { garments?: Garment[]; admin?: boolean; error?: string }
      if (!response.ok) throw new Error(data.error || "读取成衣列表失败")
      setGarments(data.garments ?? [])
      setAdmin(Boolean(data.admin))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取成衣列表失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return garments.filter((item) => {
      const text = [item.name, ...item.categories, item.size, item.note, ...item.otherPatternNames, ...(item.linkedPatternNames ?? []), ...(item.linkedPatternStudios ?? []), item.madeOn].join(" ").toLocaleLowerCase()
      return (!needle || text.includes(needle)) && (!dateFrom || item.madeOn >= dateFrom) && (!dateTo || item.madeOn <= dateTo)
    })
  }, [garments, query, dateFrom, dateTo])
  const totalQuantity = filtered.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = filtered.reduce((sum, item) => sum + item.quantity * Number(item.unitValue || 0), 0)

  return <main className="mx-auto min-h-screen max-w-6xl space-y-6 p-4 sm:p-6">
    <header className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-3"><a href="/" onClick={(event) => { event.preventDefault(); window.location.assign("/") }} className="text-sm text-muted-foreground hover:text-foreground">← 纸样库</a><h1 className="font-serif text-2xl font-semibold">我的成衣</h1></div>
      <div className="relative order-3 w-full sm:order-none sm:ml-auto sm:w-auto sm:flex-1 sm:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索成衣、标签或关联纸样" aria-label="搜索成衣" className="pl-9" /></div>
      {admin && <GarmentCreateDialog autoOpen={autoOpenCreate} initialPatternId={initialPatternId} onCreated={() => void load()} />}
    </header>

    <section className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-2 text-xs text-muted-foreground"><span>制作时间从</span><Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} aria-label="制作时间起始日期" className="w-40 text-sm" /></label>
        <label className="flex flex-col gap-2 text-xs text-muted-foreground"><span>至</span><Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} aria-label="制作时间结束日期" className="w-40 text-sm" /></label>
        {(query || dateFrom || dateTo) && <Button type="button" variant="ghost" size="sm" onClick={() => { setQuery(""); setDateFrom(""); setDateTo("") }}>清除筛选</Button>}
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <div className="rounded-lg bg-muted px-3 py-2">成衣件数 <strong className="ml-2 tabular-nums">{loading ? "—" : totalQuantity}</strong> 件</div>
        <div className="rounded-lg bg-muted px-3 py-2">成衣估值 <strong className="ml-2 tabular-nums">{loading ? "—" : `¥${totalValue.toFixed(2)}`}</strong></div>
        <span className="self-center text-xs text-muted-foreground">统计当前筛选结果（{filtered.length} 条）</span>
      </div>
    </section>

    {loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="overflow-hidden rounded-xl border border-border"><div className="aspect-[4/3] animate-pulse bg-muted" /><div className="space-y-3 p-4"><div className="h-4 w-2/3 animate-pulse rounded bg-muted" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted" /></div></div>)}</div>
      : error ? <div className="rounded-xl border border-border p-10 text-center"><p className="text-sm text-destructive">{error}</p><Button type="button" variant="link" onClick={() => void load()} className="mt-3">重试</Button></div>
      : filtered.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{filtered.map((item) => <Link prefetch={false} key={item.id} href={`/garments/${item.id}`} aria-label={`查看成衣：${item.name}`} className="block overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="aspect-[4/3] bg-muted">{item.images[0] ? <img src={fileSrc(item.images[0])} alt={item.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Shirt className="size-10 text-muted-foreground" /></div>}</div><div className="space-y-2 p-3 sm:p-4"><h2 className="line-clamp-2 font-medium">{item.name}</h2><div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground"><span>{item.size}</span><span>·</span><span>{item.quantity} 件</span><span>·</span><span>{item.madeOn}</span></div><p className="line-clamp-1 text-sm text-muted-foreground">{item.categories.join("、") || "暂无标签"}</p></div></Link>)}</div>
      : <div className="rounded-xl border border-dashed border-border py-20 text-center text-muted-foreground">{garments.length ? "没有符合条件的成衣" : "还没有成衣记录"}</div>}
  </main>
}
