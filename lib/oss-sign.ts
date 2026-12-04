import "server-only"

const rawRegion = process.env.ALI_OSS_REGION || "ap-southeast-1"
export const OSS_REGION = rawRegion.replace(/^oss-/, "")
export const OSS_BUCKET = process.env.ALI_OSS_BUCKET || "zhiyangku"

let hmacKeyPromise: Promise<CryptoKey> | null = null

/** Generate an OSS v1 presigned PUT URL using the Worker's native Web Crypto API. */
export async function signPutUrl(key: string, expiresSec = 300, contentType = ""): Promise<string> {
    if (!key) return ""

    const accessKeyId = process.env.ALI_OSS_ACCESS_KEY_ID || ""
    const accessKeySecret = process.env.ALI_OSS_ACCESS_KEY_SECRET || ""
    if (!accessKeyId || !accessKeySecret) {
        throw new Error("OSS 运行时缺少 ALI_OSS_ACCESS_KEY_ID 或 ALI_OSS_ACCESS_KEY_SECRET")
    }

    const expiration = Math.floor(Date.now() / 1000) + expiresSec
    const stringToSign = ["PUT", "", contentType, expiration.toString(), `/${OSS_BUCKET}/${key}`].join("\n")
    hmacKeyPromise ??= crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(accessKeySecret),
        { name: "HMAC", hash: "SHA-1" },
        false,
        ["sign"],
    )
    const signatureBytes = new Uint8Array(
        await crypto.subtle.sign("HMAC", await hmacKeyPromise, new TextEncoder().encode(stringToSign)),
    )
    let binary = ""
    for (const byte of signatureBytes) binary += String.fromCharCode(byte)
    const signature = btoa(binary)
    const url = new URL(`https://${OSS_BUCKET}.oss-${OSS_REGION}.aliyuncs.com/${key}`)
    url.searchParams.set("OSSAccessKeyId", accessKeyId)
    url.searchParams.set("Expires", expiration.toString())
    url.searchParams.set("Signature", signature)
    return url.toString()
}
