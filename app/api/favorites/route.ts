import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { galleryFavorites } from "@/lib/db/schema"
import { queryDb, sqlDb } from "@/lib/db"
import { queryWithRetry } from "@/lib/db/retry"
import { isAdmin } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

async function getPatternIds() {
  const [row] = await queryDb((db) => db.select({ patternIds: galleryFavorites.patternIds }).from(galleryFavorites).where(eq(galleryFavorites.id, 1)).limit(1))
  return row?.patternIds ?? []
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 })
  try {
    return NextResponse.json({ ids: await getPatternIds() }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("[favorites] read error:", error)
    return NextResponse.json({ error: "读取云端收藏失败" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "请先登录管理员账号" }, { status: 401 })
  try {
    const body = await request.json() as { ids?: unknown; id?: unknown; favorite?: unknown }
    if (Array.isArray(body.ids)) {
      const ids = [...new Set(body.ids.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))]
      await queryWithRetry(() => sqlDb`
        UPDATE gallery_favorites
        SET pattern_ids = ARRAY(SELECT DISTINCT unnest(pattern_ids || ${ids}::integer[])), updated_at = NOW()
        WHERE id = 1
      `)
    } else {
      const id = Number(body.id)
      if (!Number.isSafeInteger(id) || id < 1 || typeof body.favorite !== "boolean") {
        return NextResponse.json({ error: "收藏数据格式无效" }, { status: 400 })
      }
      await queryWithRetry(() => sqlDb`
        UPDATE gallery_favorites
        SET pattern_ids = CASE
          WHEN ${body.favorite} THEN CASE WHEN ${id} = ANY(pattern_ids) THEN pattern_ids ELSE array_append(pattern_ids, ${id}) END
          ELSE array_remove(pattern_ids, ${id})
        END,
        updated_at = NOW()
        WHERE id = 1
      `)
    }
    return NextResponse.json({ ids: await getPatternIds() }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("[favorites] write error:", error)
    return NextResponse.json({ error: "同步云端收藏失败" }, { status: 500 })
  }
}
