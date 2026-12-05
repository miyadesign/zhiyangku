import { NextResponse } from "next/server"
import { isAdmin } from "@/lib/admin-auth"
import { getGarments } from "@/lib/garments"
import { getPatternLinkOptions } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const [garments, admin, patterns] = await Promise.all([getGarments(), isAdmin(), getPatternLinkOptions()])
    const patternById = new Map(patterns.map((pattern) => [pattern.id, pattern]))
    const withPatternNames = garments.map((garment) => ({
      ...garment,
      linkedPatternNames: garment.patternIds.map((id) => patternById.get(id)?.name).filter((name): name is string => Boolean(name)),
      linkedPatternStudios: garment.patternIds.map((id) => patternById.get(id)?.studio).filter((studio): studio is string => Boolean(studio)),
    }))
    return NextResponse.json({ garments: withPatternNames, admin }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[garments] list error:", error)
    return NextResponse.json({ error: "读取成衣列表失败" }, { status: 500 })
  }
}
