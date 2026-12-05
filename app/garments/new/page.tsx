import { redirect } from "next/navigation"
import { isAdmin } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export default async function NewGarmentPage({ searchParams }: { searchParams: Promise<{ patternId?: string }> }) {
  if (!(await isAdmin())) redirect("/")
  const { patternId } = await searchParams
  const id = Number(patternId)
  redirect(Number.isSafeInteger(id) && id > 0 ? `/garments?create=1&patternId=${id}` : "/garments?create=1")
}
