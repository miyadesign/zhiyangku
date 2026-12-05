import Link from "next/link"
import { notFound } from "next/navigation"
import { Pencil } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { getGarment } from "@/lib/garments"
import { getPatternSummariesByIds } from "@/lib/queries"
import { isAdmin } from "@/lib/admin-auth"
import { GarmentImageViewer } from "@/components/garment-image-viewer"

export const dynamic = "force-dynamic"

export default async function GarmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id) || id < 1) notFound()
  const [garment, admin] = await Promise.all([getGarment(id), isAdmin()])
  if (!garment) notFound()
  const linkedPatterns = await getPatternSummariesByIds(garment.patternIds)
  return <main className="mx-auto min-h-screen max-w-5xl space-y-6 p-4 sm:p-6">
    <header className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><Link href="/garments" className="text-sm text-muted-foreground hover:text-foreground">← 我的成衣</Link><h1 className="font-serif text-2xl font-semibold">{garment.name}</h1></div>{admin && <Link href={`/garments/${id}/edit`} className={cn(buttonVariants({ variant: "outline" }))}><Pencil className="size-4" />编辑</Link>}</header>
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_20rem]">
      <GarmentImageViewer images={garment.images} name={garment.name} />
      <section className="h-fit space-y-4 rounded-xl border border-border bg-card p-5"><div><p className="text-sm text-muted-foreground">尺码</p><p className="font-medium">{garment.size}</p></div><div><p className="text-sm text-muted-foreground">品类</p><p>{garment.categories.join("、") || "未分类"}</p></div><div><p className="text-sm text-muted-foreground">成衣件数</p><p>{garment.quantity} 件</p></div><div><p className="text-sm text-muted-foreground">单件估值</p><p>¥{Number(garment.unitValue).toFixed(2)}</p></div><div><p className="text-sm text-muted-foreground">制作时间</p><p>{garment.madeOn}</p></div>{garment.note && <div><p className="text-sm text-muted-foreground">备注</p><p className="whitespace-pre-wrap">{garment.note}</p></div>}<div><p className="mb-2 text-sm text-muted-foreground">关联纸样</p>{linkedPatterns.length ? <ul className="space-y-2">{linkedPatterns.map((pattern) => <li key={pattern.id} className="text-sm">{pattern.name} · {pattern.studio}</li>)}</ul> : <p className="text-sm">无关联纸样</p>}{garment.otherPatternNames.length > 0 && <p className="mt-2 text-sm">其他纸样：{garment.otherPatternNames.join("、")}</p>}</div></section>
    </div>
  </main>
}
