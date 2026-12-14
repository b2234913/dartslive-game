/**
 * Compresses an avatar data URL down to a lightweight 96x96 JPEG (~6–12 KB)
 * so Supabase Realtime Broadcast payloads remain fast and well under size limits.
 */
export async function compressAvatarForSync(
  dataUrl: string | undefined,
): Promise<string | undefined> {
  if (!dataUrl) return undefined
  // Already tiny enough to transmit as-is
  if (dataUrl.length <= 16_000) return dataUrl

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return undefined
  }

  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const size = 96
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(undefined)
          return
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        const out = canvas.toDataURL('image/jpeg', 0.72)
        resolve(out.length <= 28_000 ? out : undefined)
      } catch {
        resolve(undefined)
      }
    }
    img.onerror = () => resolve(undefined)
    img.src = dataUrl
  })
}
