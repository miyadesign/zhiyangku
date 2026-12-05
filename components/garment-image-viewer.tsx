"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { fileSrc, imgOnError, imgOnLoad } from "@/lib/gallery-types"

export function GarmentImageViewer({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const active = images[index]
  const previous = () => setIndex((current) => (current + images.length - 1) % images.length)
  const next = () => setIndex((current) => (current + 1) % images.length)
  return <>
    <section className="space-y-3">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
        {active && <button type="button" onClick={() => setExpanded(true)} aria-label="放大查看成衣图片" className="absolute inset-0 z-[1] cursor-zoom-in"><img src={fileSrc(active)} alt={`${name} 图片 ${index + 1}`} onLoad={imgOnLoad} onError={imgOnError} className="h-full w-full object-contain" /></button>}
        {images.length > 1 && <><button type="button" aria-label="上一张" onClick={previous} className="absolute left-3 z-[2] inline-flex size-10 items-center justify-center rounded-full bg-background/90 shadow"><ChevronLeft /></button><button type="button" aria-label="下一张" onClick={next} className="absolute right-3 z-[2] inline-flex size-10 items-center justify-center rounded-full bg-background/90 shadow"><ChevronRight /></button><span className="absolute bottom-3 z-[2] rounded-full bg-background/90 px-3 py-1 text-xs tabular-nums">{index + 1} / {images.length}</span></>}
      </div>
      {images.length > 1 && <div className="flex gap-2 overflow-x-auto">{images.map((image, i) => <button key={`${image}-${i}`} type="button" onClick={() => setIndex(i)} aria-label={`切换到第 ${i + 1} 张图片`} aria-pressed={i === index} className={`size-16 shrink-0 overflow-hidden rounded-md border-2 ${i === index ? "border-primary" : "border-transparent"}`}><img src={fileSrc(image)} alt="" onLoad={imgOnLoad} onError={imgOnError} className="h-full w-full object-cover" /></button>)}</div>}
    </section>
    {expanded && active && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-8" role="dialog" aria-modal="true" aria-label={`${name} 图片查看`}>
      <button type="button" aria-label="关闭图片" onClick={() => setExpanded(false)} className="absolute right-4 top-4 z-10 inline-flex size-10 items-center justify-center rounded-full bg-white/15 text-white"><X /></button>
      <img src={fileSrc(active)} alt={`${name} 图片 ${index + 1}`} onLoad={imgOnLoad} onError={imgOnError} className="max-h-full max-w-full object-contain" />
      {images.length > 1 && <><button type="button" aria-label="上一张" onClick={previous} className="absolute left-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white"><ChevronLeft /></button><button type="button" aria-label="下一张" onClick={next} className="absolute right-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white"><ChevronRight /></button><div className="absolute bottom-4 rounded-full bg-black/50 px-3 py-1 text-sm text-white">{index + 1} / {images.length}</div></>}
    </div>}
  </>
}
