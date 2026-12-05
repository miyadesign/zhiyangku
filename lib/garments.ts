import "server-only"
import { desc, eq } from "drizzle-orm"
import { unstable_cache } from "next/cache"
import { garments } from "@/lib/db/schema"
import { queryDb } from "@/lib/db"

export type Garment = {
  id: number
  name: string
  images: string[]
  size: string
  categories: string[]
  patternIds: number[]
  otherPatternNames: string[]
  linkedPatternNames?: string[]
  linkedPatternStudios?: string[]
  quantity: number
  unitValue: string
  madeOn: string
  note: string
}

function publicImageUrl(key: string) {
  if (/^https?:\/\//i.test(key)) return key
  return `/api/file?key=${encodeURIComponent(key)}`
}

function toGarment(row: typeof garments.$inferSelect): Garment {
  return {
    id: row.id,
    name: row.name,
    images: (row.images ?? []).map(publicImageUrl),
    size: row.size,
    categories: row.categories ?? [],
    patternIds: row.patternIds ?? [],
    otherPatternNames: row.otherPatternNames ?? [],
    quantity: row.quantity,
    unitValue: row.unitValue,
    madeOn: row.madeOn,
    note: row.note ?? "",
  }
}

export async function getGarments(): Promise<Garment[]> {
  const rows = await getGarmentRowsCached()
  return rows.map(toGarment)
}

const getGarmentRowsCached = unstable_cache(
  async () => queryDb((db) => db.select().from(garments).orderBy(desc(garments.madeOn), desc(garments.id))),
  ["garments-list"],
  { revalidate: 3600, tags: ["garments"] },
)

export async function getGarment(id: number): Promise<Garment | null> {
  const row = await getGarmentByIdCached(id)
  return row ? toGarment(row) : null
}

const getGarmentByIdCached = unstable_cache(
  async (id: number) => queryDb(async (db) => {
    const [row] = await db.select().from(garments).where(eq(garments.id, id)).limit(1)
    return row ?? null
  }),
  ["garment-detail"],
  { revalidate: 3600, tags: ["garments"] },
)

export async function getGarmentSummariesByPattern() {
  const rows = await getGarmentSummariesCached()
  const summaries = new Map<number, { id: number; name: string; quantity: number }[]>()
  for (const row of rows) for (const patternId of row.patternIds ?? []) {
    const list = summaries.get(patternId) ?? []
    list.push({ id: row.id, name: row.name, quantity: row.quantity })
    summaries.set(patternId, list)
  }
  return Object.fromEntries(summaries)
}

const getGarmentSummariesCached = unstable_cache(
  async () => queryDb((db) => db.select({ id: garments.id, name: garments.name, quantity: garments.quantity, patternIds: garments.patternIds }).from(garments)),
  ["garment-pattern-summaries"],
  { revalidate: 3600, tags: ["garments"] },
)
