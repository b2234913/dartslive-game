/**
 * Client-side avatar image processor:
 * Center-crops uploaded images to a crisp 160x160 square and compresses them
 * to WebP (with JPEG fallback) so avatars stay tiny (~8-18 KB) in localStorage.
 */

const AVATAR_SIZE = 160
const MAX_INPUT_BYTES = 10 * 1024 * 1024 // 10 MB raw upload guard

export async function processAvatarFile(
  file: File,
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: '請選擇圖片檔案（JPG / PNG / WebP / GIF）' }
  }
  if (file.size > MAX_INPUT_BYTES) {
    return { ok: false, error: '圖片檔案過大，請選擇小於 10 MB 的圖片' }
  }

  try {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('read_error'))
      reader.readAsDataURL(file)
    })

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('decode_error'))
      el.src = rawDataUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = AVATAR_SIZE
    canvas.height = AVATAR_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return { ok: false, error: '瀏覽器不支援圖片處理' }
    }

    // Center-crop to square
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height)
    const sx = ((img.naturalWidth || img.width) - side) / 2
    const sy = ((img.naturalHeight || img.height) - side) / 2

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)

    let out = canvas.toDataURL('image/webp', 0.84)
    if (!out.startsWith('data:image/webp')) {
      out = canvas.toDataURL('image/jpeg', 0.85)
    }

    return { ok: true, dataUrl: out }
  } catch {
    return { ok: false, error: '無法讀取或轉換此圖片，請改用 JPG 或 PNG' }
  }
}
