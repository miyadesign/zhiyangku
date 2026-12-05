"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { LoaderCircle, Plus } from "lucide-react"
import { GarmentForm } from "@/components/garment-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Options = {
  patterns: { id: number; name: string; studio: string; categories: string[] }[]
  tags: { name: string; color: string }[]
}

export function GarmentCreateDialog({ onCreated, autoOpen = false, initialPatternId }: { onCreated: () => void; autoOpen?: boolean; initialPatternId?: number }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<Options | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const didAutoOpen = useRef(false)

  const showDialog = useCallback(async () => {
    setOpen(true)
    if (options || loading) return
    setLoading(true)
    setError("")
    try {
      const response = await fetch("/api/garments/options", { cache: "no-store" })
      const data = await response.json() as Options & { error?: string }
      if (!response.ok) throw new Error(data.error || "读取表单选项失败")
      setOptions(data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取表单选项失败")
    } finally {
      setLoading(false)
    }
  }, [loading, options])

  useEffect(() => {
    if (autoOpen && !didAutoOpen.current) {
      didAutoOpen.current = true
      void showDialog()
    }
  }, [autoOpen, showDialog])

  return <>
    <Button onClick={() => void showDialog()}><Plus className="size-4" />新增成衣</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
          <DialogTitle className="font-serif">新增成衣</DialogTitle>
        </DialogHeader>
        {loading && <div className="flex shrink-0 items-center gap-2 px-5 py-2 text-xs text-muted-foreground"><LoaderCircle className="size-3.5 animate-spin" />正在读取纸样和标签</div>}
        {error && !loading && <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-2 text-xs text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={() => { setOptions(null); void showDialog() }}>重试</Button></div>}
        <GarmentForm modal patterns={options?.patterns ?? []} tags={options?.tags ?? []} initialPatternIds={initialPatternId ? [initialPatternId] : []} onCancel={() => setOpen(false)} onSaved={() => { setOpen(false); onCreated() }} />
      </DialogContent>
    </Dialog>
  </>
}
