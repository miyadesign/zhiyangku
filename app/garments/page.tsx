import { GarmentsList } from "@/components/garments-list"

// Keep the route shell independent of the database. The list is fetched by the
// client after navigation so a slow database cannot delay entering the page.
export const dynamic = "force-dynamic"

export default async function GarmentsPage({ searchParams }: { searchParams: Promise<{ create?: string; patternId?: string }> }) {
  const query = await searchParams
  const patternId = Number(query.patternId)
  const initialPatternId = Number.isSafeInteger(patternId) && patternId > 0 ? patternId : undefined
  return <GarmentsList autoOpenCreate={query.create === "1"} initialPatternId={initialPatternId} />
}
