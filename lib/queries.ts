import "server-only"
import { asc, count, desc, inArray, max } from "drizzle-orm"
import { unstable_cache } from "next/cache"
import { queryDb } from "@/lib/db"
import { patterns, tags } from "@/lib/db/schema"
import type { TagInfo } from "@/lib/constants"
import type { GalleryPattern } from "@/lib/gallery-types"

/**
 * DB 里只存 OSS key（如 patterns/images/xxx.png）。
 * 服务端在缓存层就把 key 转成带签名的 CDN URL，
 * 前端拿到 https://...oss-ap-southeast-1...aliyuncs.com/...?Signature=xxx，
 * 浏览器直接走 CDN 并发拉取，不需要再请求我们的 Next.js 路由中转。
 */
function toAccessibleUrl(key: string | null): string {
    if (!key) return ""
    let normalizedKey: string = key
    // 修复此前编辑保存时误写进数据库的代理地址；同时让已有受影响纸样
    // 在下一次读取时即可恢复显示，无需用户再次编辑并保存。
    for (let depth = 0; depth < 10; depth += 1) {
        try {
            const url = new URL(normalizedKey, "https://local.invalid")
            if (url.pathname !== "/api/file") break
            const originalKey = url.searchParams.get("key")
            if (!originalKey) break
            normalizedKey = originalKey
        } catch {
            // 原始 OSS key 不是 URL，继续走下面的代理逻辑。
            break
        }
    }
    // Cloudinary 等历史外链继续直连；OSS 图片和文件经本站读取，
    // 这样每次请求都会重新签名，不会因页面或浏览器缓存着过期的一小时 URL 而破图。
    if (/^https?:\/\//i.test(normalizedKey)) {
        try {
            const url = new URL(normalizedKey)
            if (!url.hostname.endsWith(".aliyuncs.com")) return normalizedKey
            normalizedKey = decodeURIComponent(url.pathname.replace(/^\//, ""))
        } catch {
            return normalizedKey
        }
    }
    return `/api/file?key=${encodeURIComponent(normalizedKey)}`
}

// 仅缓存数据库原始行（OSS key）。签名 URL 每次重新生成，
// 避免 unstable_cache 缓存住 1 小时后过期的签名导致破图。
//
// 写入路径：createPattern/createPatternsBatch/updatePattern/deletePattern
//   调用 updateTag("patterns")，Next.js 会把标记为该 tag 的所有缓存标记失效，
//   下次读取会重新走 DB；不在原 unstable_cache 里读取，避免 30s 内还命中旧数据。
const getAllPatternsRawCached = unstable_cache(
    async () => {
        return queryDb(async (db) => {
            const rows = await db.select().from(patterns).orderBy(desc(patterns.createdAt))
            return rows.map((r) => ({
                id: r.id,
                name: r.name,
                studio: r.studio,
                categories: r.categories ?? [],
                // 兜底：极少数情况下 images 为空数组时保持空
                imageKeys: r.images ?? [],
                fileKey: r.fileUrl ?? null,
                fileName: r.fileName ?? null,
                cloudDriveUrl: r.cloudDriveUrl ?? null,
                note: r.note,
            }))
        })
    },
    ["patterns-list"],
    { revalidate: 5, tags: ["patterns"] },
)

export async function getAllPatterns(): Promise<GalleryPattern[]> {
    const rows = await getAllPatternsRawCached()
    return rows.map((r) => {
        const imageUrls = r.imageKeys.map((k) => toAccessibleUrl(k)).filter(Boolean)
        return {
            id: r.id,
            name: r.name,
            studio: r.studio,
            categories: r.categories,
        imageUrls,
            thumbnailUrl: imageUrls[0] ?? "",
            fileUrl: r.fileKey ? toAccessibleUrl(r.fileKey) : null,
            fileName: r.fileName,
            cloudDriveUrl: r.cloudDriveUrl,
            note: r.note,
        }
    })
}

export async function getPatternsByIds(ids: number[]): Promise<GalleryPattern[]> {
    const uniqueIds = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))]
    if (uniqueIds.length === 0) return []
    const rows = await queryDb((db) => db.select().from(patterns).where(inArray(patterns.id, uniqueIds)))
    return rows.map((row) => {
        const imageUrls = (row.images ?? []).map(toAccessibleUrl).filter(Boolean)
        return {
            id: row.id,
            name: row.name,
            studio: row.studio,
            categories: row.categories ?? [],
            imageUrls,
            thumbnailUrl: imageUrls[0] ?? "",
            fileUrl: row.fileUrl ? toAccessibleUrl(row.fileUrl) : null,
            fileName: row.fileName,
            cloudDriveUrl: row.cloudDriveUrl,
            note: row.note,
        }
    })
}

export async function getPatternLinkOptions() {
    return getPatternLinkOptionsCached()
}

const getPatternLinkOptionsCached = unstable_cache(
    async () => queryDb((db) => db.select({ id: patterns.id, name: patterns.name, studio: patterns.studio, categories: patterns.categories }).from(patterns).orderBy(desc(patterns.createdAt))),
    ["pattern-link-options"],
    { revalidate: 3600, tags: ["patterns"] },
)

export async function getPatternSummariesByIds(ids: number[]) {
    const uniqueIds = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))]
    if (uniqueIds.length === 0) return []
    return queryDb((db) => db.select({ id: patterns.id, name: patterns.name, studio: patterns.studio }).from(patterns).where(inArray(patterns.id, uniqueIds)))
}

const getAllTagsCached = unstable_cache(
    async () => {
        return queryDb(async (db) => {
            const rows = await db
                .select()
                .from(tags)
                .orderBy(asc(tags.sortOrder), asc(tags.id))
            return rows.map((t) => ({
                id: t.id,
                name: t.name,
                color: t.color,
                sortOrder: t.sortOrder,
            }))
        })
    },
    ["tags-list"],
    { revalidate: 5, tags: ["tags"] },
)

export type TagRecord = {
    id: number
    name: string
    color: string
    sortOrder: number
}

export async function getAllTags(): Promise<TagRecord[]> {
    return getAllTagsCached()
}

/**
 * Cheap change detector for background sync. It reads only a single aggregate
 * row from patterns and the small tag list; clients fetch the full gallery only
 * when this revision changes.
 */
export async function getGalleryRevision(): Promise<string> {
    const [patternSummary, tagRows] = await Promise.all([
        queryDb((db) => db.select({
            total: count(),
            maxId: max(patterns.id),
            lastUpdated: max(patterns.updatedAt),
        }).from(patterns)),
        queryDb((db) => db.select({
            id: tags.id,
            name: tags.name,
            color: tags.color,
            sortOrder: tags.sortOrder,
        }).from(tags).orderBy(asc(tags.id))),
    ])
    const summary = patternSummary[0]
    return JSON.stringify([
        summary?.total ?? 0,
        summary?.maxId ?? null,
        summary?.lastUpdated?.toISOString() ?? null,
        tagRows,
    ])
}

export async function getTagInfos(): Promise<TagInfo[]> {
    const rows = await getAllTags()
    return rows.map((t) => ({ name: t.name, color: t.color as TagInfo["color"] }))
}
