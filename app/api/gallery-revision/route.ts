import { NextResponse } from "next/server"
import { getGalleryRevision } from "@/lib/queries"

export const dynamic = "force-dynamic"

/** Small polling response, avoiding Server Action/RSC serialization overhead. */
export async function GET() {
  try {
    const revision = await getGalleryRevision()
    return NextResponse.json({ revision }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[gallery-revision] error:", error)
    return NextResponse.json({ error: "读取数据版本失败" }, { status: 500 })
  }
}
