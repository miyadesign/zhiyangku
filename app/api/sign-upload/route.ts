import { type NextRequest, NextResponse } from "next/server"
import { signPutUrl } from "@/lib/oss-sign"
import { isAdmin } from "@/lib/admin-auth"

/**
 * 签发 OSS 直传 PUT URL。
 *
 * 为什么需要这个？
 * - 浏览器直接 PUT 到 OSS 跳开 Next.js 中转：节省"浏览器→Next.js→OSS"两跳
 *   网络，特别是 OSS 在新加坡（oss-ap-southeast-1）跨洲时，跳数越少越快
 * - 服务端用 AK 计算签名 URL，浏览器拿到 URL 直接 PUT，不需要 AK
 * - 签名 URL 短时（默认 5 分钟），用完即焚
 *
 * OSS Bucket 的 CORS 应预先配置。若直传被 CORS 拦截，客户端会回退到中转。
 *
 * 加速：如果 env ALI_OSS_ACCELERATE=1，会走 oss-accelerate.aliyuncs.com + v4 签名，
 *      跨境场景下 SSL 握手从 ~2s 降到 ~0.1s，130KB 小文件从 15s+ 降到 1-2s。
 *
 * 协议：GET /api/sign-upload?folder=images&filename=foo.png
 *   → { uploadUrl, key, expiresAt }
 */
export const dynamic = "force-dynamic"

// 显式处理 preflight 请求（Next.js 按 HTTP 方法路由，OPTIONS 不会进 GET）
export async function OPTIONS() {
    return new NextResponse(null, {
        status: 204,
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Max-Age": "3600",
        },
    })
}

export async function GET(request: NextRequest) {
    try {
        if (!(await isAdmin())) {
            return NextResponse.json({ error: "需要管理员登录后才能上传" }, { status: 401 })
        }
        const folder = request.nextUrl.searchParams.get("folder")
        const filename = request.nextUrl.searchParams.get("filename") || "upload"
        if (folder !== "images" && folder !== "files") {
            return NextResponse.json({ error: "folder 必须为 images 或 files" }, { status: 400 })
        }

        const contentType = request.nextUrl.searchParams.get("contentType") || ""
        const key = buildKey(filename, folder)
        const uploadUrl = await signPutUrl(key, 300, contentType)

        console.log("[sign-upload] 生成签名成功:", {
            key,
            uploadUrl,
        })

        return NextResponse.json(
            {
                uploadUrl,
                key,
                expiresAt: Date.now() + 300_000,
            },
            {
                headers: {
                    "Access-Control-Allow-Origin": "*",
                },
            },
        )
    } catch (error) {
        console.error("[sign-upload] error:", error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "签名失败" },
            { status: 500 },
        )
    }
}

function buildKey(filename: string, folder: "images" | "files"): string {
    const baseName = filename.replace(/[/\\:*?"<>|]/g, "_")
    const ext = baseName.match(/\.[^.]+$/)?.[0] || (folder === "images" ? ".png" : "")
    const stamp = Date.now().toString(36)
    const rand = Math.random().toString(36).slice(2, 8)
    return `patterns/${folder}/${stamp}_${rand}${ext}`
}
