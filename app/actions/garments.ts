"use server"

import { eq, inArray } from "drizzle-orm"
import { revalidatePath, updateTag } from "next/cache"
import { garments, patterns } from "@/lib/db/schema"
import { queryDb } from "@/lib/db"
import { requireAdmin } from "@/lib/admin-auth"
import type { Garment } from "@/lib/garments"

export type GarmentInput = Omit<Garment, "id"> & { id?: number; otherCategories?: string[] }

function normalizeImages(images: string[]) {
  return [...new Set(images.map((value) => {
    try {
      const url = new URL(value, "https://local.invalid")
      return url.pathname === "/api/file" ? (url.searchParams.get("key") ?? value) : value
    } catch {
      return value
    }
  }).filter(Boolean))]
}

function cleanInput(input: GarmentInput) {
  const name = input.name.trim()
  const size = input.size.trim()
  const images = normalizeImages(input.images)
  const quantity = Math.floor(Number(input.quantity))
  const unitValue = Number(input.unitValue)
  const madeOn = input.madeOn
  if (!name) throw new Error("请填写成衣名称")
  if (!images.length) throw new Error("请至少上传一张成衣图片")
  if (!size) throw new Error("请选择尺码")
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error("成衣件数必须大于 0")
  if (!Number.isFinite(unitValue) || unitValue < 0) throw new Error("单件估值不能小于 0")
  if (!/^\d{4}-\d{2}-\d{2}$/.test(madeOn)) throw new Error("请选择有效的制作日期")
  return {
    name,
    images,
    size,
    categories: [] as string[],
    otherCategories: [...new Set((input.otherCategories ?? []).map((value) => value.trim()).filter(Boolean))],
    patternIds: [...new Set(input.patternIds.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))],
    otherPatternNames: [...new Set(input.otherPatternNames.map((value) => value.trim()).filter(Boolean))],
    quantity,
    unitValue: unitValue.toFixed(2),
    madeOn,
    note: input.note.trim() || null,
  }
}

export async function saveGarment(input: GarmentInput) {
  await requireAdmin()
  const data = cleanInput(input)
  const linkedPatterns = data.patternIds.length
    ? await queryDb((db) => db.select({ id: patterns.id, categories: patterns.categories }).from(patterns).where(inArray(patterns.id, data.patternIds)))
    : []
  if (data.patternIds.length) {
    const ids = new Set(linkedPatterns.map((row) => row.id))
    if (data.patternIds.some((id) => !ids.has(id))) throw new Error("所选纸样已不存在，请刷新后重试")
  }
  data.categories = [...new Set([
    ...linkedPatterns.flatMap((pattern) => pattern.categories ?? []),
    ...(data.otherPatternNames.length ? data.otherCategories : []),
  ])]
  const { otherCategories: _otherCategories, ...persistedData } = data
  const id = await queryDb(async (db) => {
    if (input.id) {
      await db.update(garments).set({ ...persistedData, updatedAt: new Date() }).where(eq(garments.id, input.id))
      return input.id
    }
    const [row] = await db.insert(garments).values(persistedData).returning({ id: garments.id })
    return row?.id
  })
  if (!id) throw new Error("保存成衣失败")
  updateTag("garments")
  revalidatePath("/garments")
  revalidatePath(`/garments/${id}`)
  revalidatePath("/")
  return id
}

export async function removeGarment(id: number) {
  await requireAdmin()
  await queryDb((db) => db.delete(garments).where(eq(garments.id, id)))
  updateTag("garments")
  revalidatePath("/garments")
  revalidatePath(`/garments/${id}`)
  revalidatePath("/")
}
