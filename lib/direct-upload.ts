"use client"
import { compressImageFile } from "@/lib/image-compress"

/**
 * 客户端上传文件到阿里云 OSS。
 *
 * 关键路径选择：
 * - OSS 在新加坡，中国大陆浏览器到 OSS 单次 SSL 握手 ~2s（跨洲跨境）。
 *   哪怕 130KB 文件，直传 1 次也要付 2s 握手 + 传输 = 3-5s。
 * - 中转路径（浏览器 → Next.js → OSS）：浏览器这一跳只走 Next.js（同机房
 *   或同服务商就 ~50ms），服务端 put 到 OSS 时也只付 1 次握手 = 同等时长。
 *
 * 优先直传 OSS，减少 Worker 收到文件正文和转发数据的计算；
 * 如果 OSS CORS 或网络导致直传失败，再退回同源中转。
 */

export interface UploadResult {
    key: string
}

// Key by File identity, not filename/size/mtime: separate workbook images can
// share all three metadata fields while containing different bytes.
const uploadCache = new WeakMap<File, Map<"images" | "files", Promise<string>>>()

/** 生成 OSS key：与 lib/oss.ts 中规则一致，前置到这里让客户端尽早拿到 key */
function buildKey(filename: string, folder: "images" | "files"): string {
    const baseName = filename.replace(/[/\\:*?"<>|]/g, "_")
    const ext = baseName.match(/\.[^.]+$/)?.[0] || (folder === "images" ? ".png" : "")
    const stamp = Date.now().toString(36)
    const rand = Math.random().toString(36).slice(2, 8)
    return `patterns/${folder}/${stamp}_${rand}${ext}`
}

interface SignedUpload {
    uploadUrl: string
    key: string
    expiresAt: number
}

/** 向 /api/sign-upload 请求一个 PUT 签名 URL（直传路径用） */
async function getSignedUpload(
    filename: string,
    folder: "images" | "files",
    contentType = "",
): Promise<SignedUpload> {
    const params = new URLSearchParams({ folder, filename })
    if (contentType) params.set("contentType", contentType)
    const url = `/api/sign-upload?${params.toString()}`
    console.log("[upload] 请求签名:", url)
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    console.log("[upload] 签名响应:", r.status, r.statusText)
    if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || `签名失败 (${r.status})`)
    }
    const data = await r.json() as SignedUpload
    console.log("[upload] 签名成功, URL:", data.uploadUrl?.slice(0, 80) + "...")
    return data
}

/**
 * 中转上传：浏览器 → Next.js /api/upload → 服务端 putStream 到 OSS。
 *
 * 为什么默认走中转：
 * - 中转只需 1 次到 Next.js 的 HTTPS + 1 次服务端到 OSS 的 HTTPS
 * - 没有 CORS 预检（浏览器 → Next.js 同源）
 * - 没有签名 URL 校验失败的复杂错误（CORS 没配 / v4/v1 不匹配）
 * - 服务端到 OSS 内网连通比浏览器到 OSS 公网快很多
 *
 * 性能日志：上传完后打总耗时 + 服务端报告的耗时（如果服务端 X-Server-Time header 回传），
 * 便于在浏览器里就能看出瓶颈在哪一段。
 */
async function uploadViaProxy(
    fileToUpload: File,
    filename: string,
    folder: "images" | "files",
): Promise<string> {
    const key = buildKey(filename, folder)
    const t0 = performance.now()
    const r = await fetch("/api/upload", {
        method: "POST",
        // 不显式设置 Content-Length，浏览器自动加（由 file.size 决定）。
        // 不用 multipart/form-data，省一次 boundary 编码 + 解析。
        headers: {
            "content-type": "application/octet-stream",
            "x-filename": encodeURIComponent(filename),
            "x-folder": folder,
            "x-oss-key": key,
        },
        body: fileToUpload,
        // 中转路径让客户端等久些没关系；但仍要有限度，免得挂死
        signal: AbortSignal.timeout(120_000),
    })
    if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || `上传失败 (${r.status})`)
    }
    if (typeof window !== "undefined") {
        // 只在浏览器里打日志，SSR 不会有 performance
        const ms = Math.round(performance.now() - t0)
        // 服务端 put 耗时（通过 Server-Timing header 回传，如果服务端配了的话）
        const serverTiming = r.headers.get("server-timing") || ""
        const kb = (fileToUpload.size / 1024).toFixed(1)
        console.log(
            `[upload] 中转 ${kb}KB ${filename} → ${ms}ms ${serverTiming ? "(" + serverTiming + ")" : ""}`,
        )
    }
    const data = (await r.json()) as UploadResult
    return data.key
}

/**
 * 直传路径：浏览器拿签名 URL 后直接 PUT 到 OSS，跳开 Next.js 中转。
 * 单次 SSL 握手（浏览器→OSS 新加坡）vs 两跳（浏览器→Vercel→OSS）。
 * 跨境场景下直传比中转快 5-10s。
 */
async function tryDirectPut(
    fileToUpload: File,
    filename: string,
    folder: "images" | "files",
): Promise<string> {
    console.log("[upload] 开始直传:", filename, fileToUpload.size, "bytes")
    const contentType = fileToUpload.type || "application/octet-stream"
    const signed = await getSignedUpload(filename, folder, contentType)
    const t0 = performance.now()
    console.log("[upload] 开始 PUT 到 OSS...")
    console.log("[upload] 签名 URL:", signed.uploadUrl)
    console.log("[upload] Content-Type:", contentType)

    const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        body: fileToUpload,
        headers: {
            "Content-Type": contentType,
        },
        signal: AbortSignal.timeout(60_000),
    })
    const ms = Math.round(performance.now() - t0)
    console.log("[upload] PUT 响应:", put.status, put.statusText, ms + "ms")
    if (!put.ok) {
        const text = await put.text().catch(() => "")
        console.error(`[upload] 直传失败 HTTP ${put.status}: ${text}`)
        throw new Error(`直传失败 HTTP ${put.status}`)
    }
    console.log(`[upload] 直传成功 ${(fileToUpload.size / 1024).toFixed(1)}KB ${filename} → ${ms}ms`)
    return signed.key
}

/** 上传单文件到 OSS，返回存储 key（patterns/images/xxx.png）。默认走中转（稳定）。 */
export async function uploadToOssDirect(
    file: File,
    folder: "images" | "files",
    compress?: (f: File) => Promise<File>,
    useDirectPut = false, // 暂时默认走中转
): Promise<string> {
    const cached = uploadCache.get(file)?.get(folder)
    if (cached) return cached

    const p = (async () => {
        try {
            const fileToUpload = compress ? await compress(file) : file
            let directError: unknown
            if (useDirectPut) {
                try {
                    console.log("[upload] 尝试直传...")
                    return await tryDirectPut(fileToUpload, file.name, folder)
                } catch (error) {
                    directError = error
                    console.warn("[upload] 直传失败，尝试中转:", error instanceof Error ? error.message : error)
                }
            }

            try {
                console.log("[upload] 尝试中转上传...")
                return await uploadViaProxy(fileToUpload, file.name, folder)
            } catch (proxyError) {
                if (!useDirectPut) throw proxyError
                const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason)
                throw new Error(`直传：${message(directError)}；中转：${message(proxyError)}`)
            }
        } catch (e) {
            uploadCache.get(file)?.delete(folder)
            throw e
        }
    })()

    const fileCache = uploadCache.get(file) ?? new Map<"images" | "files", Promise<string>>()
    fileCache.set(folder, p)
    uploadCache.set(file, fileCache)
    return p
}

/**
 * Pipeline 版上传：服务端把 key 转成签名 URL。
 *  - 立即开始压缩（CPU bound，100-500ms）
 *  - 压缩完成立刻 PUT 到 OSS（直传）或 POST 到 /api/upload（中转）
 * 总耗时 ≈ 压缩 + 网络上传，比纯串行快。
 */
export async function uploadDirectToOssFast(
    file: File,
    folder: "images" | "files",
    compress?: (f: File) => Promise<File>,
): Promise<string> {
    const realCompress = compress ?? (folder === "images" ? async (f) => (await compressImageFile(f)).file : undefined)
    return uploadToOssDirect(file, folder, realCompress, true) // 默认直传
}

/** @deprecated 请改用 uploadDirectToOssFast，保留这个名字仅为兼容旧调用站点 */
export const uploadDirectToCloudinaryFast = uploadDirectToOssFast

/** 预热：组件挂载时主动预热签名，让第一张上传 0 等待（保留接口） */
const prefetchPromises = new Map<string, Promise<SignedUpload | null>>()
export async function prefetchSignedParams(folder: "images" | "files"): Promise<void> {
    if (prefetchPromises.has(folder)) return
    const p = getSignedUpload("warmup.bin", folder).catch(() => null)
    prefetchPromises.set(folder, p as Promise<SignedUpload | null>)
}

/**
 * 并行上传多张图片。
 * 不等一张传完再传下一张，而是同时发起所有上传，充分利用浏览器并发连接数。
 * 浏览器单域名并发上限 ~6，文件数量少时全部并行；文件多时分批。
 */
const PARALLEL_LIMIT = 6

export async function uploadMultipleToOss(
    files: File[],
    folder: "images" | "files",
    onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
    if (files.length === 0) return []
    if (files.length === 1) {
        // Callers such as MultiImageUpload compress before invoking this helper.
        // Do not repeat the expensive browser-side compression for a single image.
        const key = await uploadToOssDirect(files[0], folder, undefined, true)
        onProgress?.(1, 1)
        return [key]
    }

    const keys: string[] = new Array(files.length)
    let done = 0

    // Batch-sign once per group so multiple images do not fan out into many
    // concurrent Worker requests. The actual bytes go directly from browser to OSS.
    for (let i = 0; i < files.length; i += PARALLEL_LIMIT) {
        const batch = files.slice(i, i + PARALLEL_LIMIT)
        let uploads: SignedUpload[]
        try {
            const response = await fetch("/api/sign-upload/batch", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ folder, files: batch.map((file) => ({
                    filename: file.name,
                    contentType: file.type || "application/octet-stream",
                })) }),
                signal: AbortSignal.timeout(30_000),
            })
            if (!response.ok) throw new Error("批量签名失败")
            ;({ uploads } = await response.json() as { uploads: SignedUpload[] })
            if (!Array.isArray(uploads) || uploads.length !== batch.length) throw new Error("批量签名返回数量不匹配")
        } catch {
            // If signing is unavailable, avoid retrying the same Worker endpoint
            // once per file. Fall back to the streaming proxy directly.
            await Promise.all(batch.map(async (file, j) => {
                keys[i + j] = await uploadViaProxy(file, file.name, folder)
                done++
                onProgress?.(done, files.length)
            }))
            continue
        }
        await Promise.all(batch.map(async (file, j) => {
            const signed = uploads[j]!
            try {
                const put = await fetch(signed.uploadUrl, {
                    method: "PUT",
                    headers: { "Content-Type": file.type || "application/octet-stream" },
                    body: file,
                    signal: AbortSignal.timeout(60_000),
                })
                if (!put.ok) throw new Error(`OSS 上传失败 (${put.status})`)
                keys[i + j] = signed.key
            } catch {
                keys[i + j] = await uploadViaProxy(file, file.name, folder)
            }
            done++
            onProgress?.(done, files.length)
        }))
    }

    return keys
}
