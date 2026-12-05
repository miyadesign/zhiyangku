import { NextResponse } from "next/server"
import { isAdmin } from "@/lib/admin-auth"
import { getAllTags, getPatternLinkOptions } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "无权操作" }, { status: 401 })
  try {
    const [patterns, tags] = await Promise.all([getPatternLinkOptions(), getAllTags()])
    return NextResponse.json({ patterns, tags }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("[garments] options error:", error)
    return NextResponse.json({ error: "读取成衣表单选项失败" }, { status: 500 })
  }
}
