"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Save, Search, X } from "lucide-react"
import { toast } from "sonner"
import { saveGarment } from "@/app/actions/garments"
import { MultiImageUpload } from "@/components/multi-image-upload"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Garment } from "@/lib/garments"
import { PEOPLE_CATEGORIES } from "@/lib/constants"

const SIZES = ["均码", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "80", "90", "100", "110", "120", "130", "140", "150", "160"]

export function GarmentForm({
  garment,
  patterns,
  tags,
  initialPatternIds = [],
  modal = false,
  onCancel,
  onSaved,
}: {
  garment?: Garment | null
  patterns: { id: number; name: string; studio: string; categories: string[] }[]
  tags: { name: string; color: string }[]
  initialPatternIds?: number[]
  modal?: boolean
  onCancel?: () => void
  onSaved?: () => void
}) {
  const router = useRouter()
  const [name, setName] = useState(garment?.name ?? "")
  const [images, setImages] = useState(garment?.images ?? [])
  const [size, setSize] = useState(garment?.size ?? "M")
  const [patternIds, setPatternIds] = useState<number[]>(garment?.patternIds ?? initialPatternIds)
  const [patternQuery, setPatternQuery] = useState("")
  const [otherPatterns, setOtherPatterns] = useState((garment?.otherPatternNames ?? []).join("，"))
  const [includeOtherPatterns, setIncludeOtherPatterns] = useState((garment?.otherPatternNames.length ?? 0) > 0)
  const [otherCategories, setOtherCategories] = useState<string[]>(() => {
    const linkedIds = new Set(garment?.patternIds ?? initialPatternIds)
    const inherited = new Set(patterns.filter((pattern) => linkedIds.has(pattern.id)).flatMap((pattern) => pattern.categories))
    return (garment?.categories ?? []).filter((category) => !inherited.has(category))
  })
  const [quantity, setQuantity] = useState(String(garment?.quantity ?? 1))
  const [unitValue, setUnitValue] = useState(garment?.unitValue ?? "0")
  const [madeOn, setMadeOn] = useState(garment?.madeOn ?? new Date().toLocaleDateString("sv-SE"))
  const [note, setNote] = useState(garment?.note ?? "")
  const [saving, setSaving] = useState(false)
  const peopleTags = tags.filter((tag) => (PEOPLE_CATEGORIES as readonly string[]).includes(tag.name))
  const categoryTags = tags.filter((tag) => !(PEOPLE_CATEGORIES as readonly string[]).includes(tag.name))
  const linkedCategories = [...new Set(patterns.filter((pattern) => patternIds.includes(pattern.id)).flatMap((pattern) => pattern.categories))]
  const categories = [...new Set([...linkedCategories, ...(includeOtherPatterns ? otherCategories : [])])]
  const visiblePatterns = patternQuery.trim()
    ? patterns.filter((pattern) => {
        const query = patternQuery.trim().toLocaleLowerCase()
        const name = pattern.name.toLocaleLowerCase()
        const studio = pattern.studio.toLocaleLowerCase()
        const text = `${name} ${studio}`
        if (text.includes(query)) return true

        const words = query.split(/\s+/).filter(Boolean)
        if (words.length > 1 && words.every((word) => text.includes(word))) return true

        // Allow a compact query such as "卫兰140" to match studio="卫兰工作室"
        // and a pattern name containing "140", even though the input has no space.
        for (let split = 1; split < query.length; split += 1) {
          if (studio.includes(query.slice(0, split)) && name.includes(query.slice(split))) return true
        }
        return false
      })
    : []

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await saveGarment({
        id: garment?.id,
        name,
        images,
        size,
        categories,
        patternIds,
        otherPatternNames: includeOtherPatterns ? otherPatterns.split(/[,，;；\n]/) : [],
        otherCategories,
        quantity: Number(quantity),
        unitValue,
        madeOn,
        note,
      })
      toast.success("成衣已保存")
      onSaved?.()
      router.replace("/garments")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className={modal ? "flex max-h-full min-h-0 flex-1 flex-col" : "mx-auto max-w-4xl space-y-6 p-4 sm:p-6"}>
      {!modal && <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/garments" className="inline-flex size-9 items-center justify-center rounded-lg border border-border hover:bg-muted" aria-label="返回我的成衣"><ArrowLeft className="size-4" /></Link>
          <h1 className="font-serif text-xl font-semibold">{garment ? "编辑成衣" : "新增成衣"}</h1>
        </div>
        <div>
          <Button type="submit" disabled={saving}><Save className="size-4" />{saving ? "保存中…" : "保存"}</Button>
        </div>
      </header>}

      <div className={modal ? "min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6" : "space-y-6"}>
      <section className={modal ? "p-0" : "rounded-xl border border-border bg-card p-4 sm:p-5"}>
        <MultiImageUpload label="成衣图片" values={images} onChange={setImages} />
      </section>

      <section className={modal ? "grid gap-5 sm:grid-cols-2" : "grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 sm:p-5"}>
        <label className="flex flex-col gap-2.5 text-sm"><span>成衣名称</span><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder="例如：春季通勤衬衫" /></label>
        <label className="flex flex-col gap-2.5 text-sm"><span>尺码</span><select value={size} onChange={(e) => setSize(e.target.value)} className="h-9 w-full rounded-lg border border-input bg-background px-3">{SIZES.map((value) => <option key={value}>{value}</option>)}</select></label>

        <fieldset className="space-y-2 sm:col-span-2"><legend className="mb-2 text-sm">关联纸样（可多选）</legend><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={patternQuery} onChange={(e) => setPatternQuery(e.target.value)} placeholder="输入名称或工作室搜索纸样" className="pl-9 pr-9" />{patternQuery && <button type="button" onClick={() => setPatternQuery("")} aria-label="清除搜索" className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><X className="size-4" /></button>}</div>{patternQuery.trim() && <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-border p-2">{visiblePatterns.map((pattern) => <label key={pattern.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"><input type="checkbox" checked={patternIds.includes(pattern.id)} onChange={(e) => setPatternIds((current) => e.target.checked ? [...current, pattern.id] : current.filter((id) => id !== pattern.id))} /><span>{pattern.name}</span><span className="ml-auto text-xs text-muted-foreground">{pattern.studio}</span></label>)}{visiblePatterns.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">没有匹配的纸样</p>}</div>}{patternIds.length > 0 && <div className="space-y-2"><p className="text-xs text-muted-foreground">已关联纸样</p><div className="flex flex-wrap gap-2">{patterns.filter((pattern) => patternIds.includes(pattern.id)).map((pattern) => <button type="button" key={pattern.id} onClick={() => setPatternIds((current) => current.filter((id) => id !== pattern.id))} className="rounded-full border border-border px-3 py-1.5 text-xs hover:bg-muted">{pattern.name} · {pattern.studio} ×</button>)}</div></div>}{linkedCategories.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs"><span className="text-muted-foreground">纸样标签：</span>{linkedCategories.map((category) => <span key={category} className="rounded-full bg-muted px-2.5 py-1">{category}</span>)}</div>}<label className="flex items-center gap-2 pt-2 text-sm"><input type="checkbox" checked={includeOtherPatterns} onChange={(event) => setIncludeOtherPatterns(event.target.checked)} />其他纸样</label></fieldset>

        {includeOtherPatterns && <>
          <label className="flex flex-col gap-2.5 text-sm sm:col-span-2"><span>其他纸样名称（多个名称用逗号分隔）</span><Input value={otherPatterns} onChange={(e) => setOtherPatterns(e.target.value)} placeholder="填写纸样名称" required /></label>
          <fieldset className="space-y-3 sm:col-span-2"><legend className="mb-1 text-sm font-medium">其他纸样标签</legend><div><p className="mb-2 text-xs text-muted-foreground">人群</p><div className="flex flex-wrap gap-2">{peopleTags.map((tag) => <label key={tag.name} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><input type="checkbox" checked={otherCategories.includes(tag.name)} onChange={(e) => setOtherCategories((current) => e.target.checked ? [...current, tag.name] : current.filter((value) => value !== tag.name))} />{tag.name}</label>)}</div></div><div><p className="mb-2 text-xs text-muted-foreground">品类</p><div className="flex flex-wrap gap-2">{categoryTags.map((tag) => <label key={tag.name} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><input type="checkbox" checked={otherCategories.includes(tag.name)} onChange={(e) => setOtherCategories((current) => e.target.checked ? [...current, tag.name] : current.filter((value) => value !== tag.name))} />{tag.name}</label>)}{categoryTags.length === 0 && <span className="text-sm text-muted-foreground">暂无品类标签</span>}</div></div></fieldset>
        </>}
        <label className="flex flex-col gap-2.5 text-sm"><span>成衣件数</span><Input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
        <label className="flex flex-col gap-2.5 text-sm"><span>成衣单件估值（元）</span><Input type="number" min="0" step="0.01" value={unitValue} onChange={(e) => setUnitValue(e.target.value)} required /></label>
        <label className="flex flex-col gap-2.5 text-sm"><span>制作时间</span><Input type="date" value={madeOn} onChange={(e) => setMadeOn(e.target.value)} required /></label>
        <label className="flex flex-col gap-2.5 text-sm sm:col-span-2"><span>备注</span><Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} /></label>
      </section>
      </div>
      {modal && <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-background px-5 py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>取消</Button>
        <Button type="submit" disabled={saving}><Save className="size-4" />{saving ? "保存中…" : "保存"}</Button>
      </div>}
    </form>
  )
}
