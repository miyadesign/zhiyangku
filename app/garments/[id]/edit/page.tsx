import { notFound, redirect } from "next/navigation"
import { GarmentForm } from "@/components/garment-form"
import { isAdmin } from "@/lib/admin-auth"
import { getGarment } from "@/lib/garments"
import { getAllPatterns, getAllTags } from "@/lib/queries"

export const dynamic = "force-dynamic"

export default async function EditGarmentPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) redirect("/")
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id) || id < 1) notFound()
  const [garment, patterns, tags] = await Promise.all([getGarment(id), getAllPatterns(), getAllTags()])
  if (!garment) notFound()
  return <GarmentForm garment={garment} patterns={patterns} tags={tags} />
}
