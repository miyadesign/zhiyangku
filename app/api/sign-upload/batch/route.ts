import { NextRequest, NextResponse } from "next/server"
import { isAdmin } from "@/lib/admin-auth"
import { signPutUrl } from "@/lib/oss-sign"

export const dynamic = "force-dynamic"

type UploadItem = { filename: string; contentType: string }

function buildKey(filename: string, folder: "images" | "files") {
  const baseName = filename.replace(/[/\\:*?"<>|]/g, "_")
  const ext = baseName.match(/\.[^.]+$/)?.[0] || (folder === "images" ? ".png" : "")
  return `patterns/${folder}/${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}${ext}`
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: "需要管理员登录后才能上传" }, { status: 401 })
    const body = await request.json() as { folder?: string; files?: UploadItem[] }
    if (body.folder !== "images" && body.folder !== "files") {
      return NextResponse.json({ error: "folder 必须为 images 或 files" }, { status: 400 })
    }
    if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > 20) {
      return NextResponse.json({ error: "每次请提交 1–20 张图片" }, { status: 400 })
    }
    const uploads = await Promise.all(body.files.map(async ({ filename, contentType }) => {
      if (typeof filename !== "string" || filename.length > 255 || typeof contentType !== "string" || contentType.length > 127) {
        throw new Error("图片信息无效")
      }
      const key = buildKey(filename, body.folder as "images" | "files")
      return { key, uploadUrl: await signPutUrl(key, 300, contentType) }
    }))
    return NextResponse.json({ uploads }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[sign-upload-batch] error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "批量签名失败" }, { status: 500 })
  }
}
