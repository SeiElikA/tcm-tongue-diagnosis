export interface ProcessedImage {
  image: Blob
  thumb: Blob
  width: number
  height: number
}

/** 存檔用的長邊上限：足夠看清舌苔紋理，又不會讓本機空間很快用完 */
const IMAGE_MAX_SIDE = 1600
const THUMB_MAX_SIDE = 480

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('無法輸出影像'))), 'image/jpeg', quality)
  })
}

function scaleTo(source: CanvasImageSource, sw: number, sh: number, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(sw, sh))
  const w = Math.max(1, Math.round(sw * scale))
  const h = Math.max(1, Math.round(sh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('瀏覽器不支援影像處理')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, sw, sh, 0, 0, w, h)
  return canvas
}

async function encode(source: CanvasImageSource, width: number, height: number): Promise<ProcessedImage> {
  const full = scaleTo(source, width, height, IMAGE_MAX_SIDE)
  const thumb = scaleTo(full, full.width, full.height, THUMB_MAX_SIDE)
  const [imageBlob, thumbBlob] = await Promise.all([canvasToBlob(full, 0.88), canvasToBlob(thumb, 0.8)])
  return { image: imageBlob, thumb: thumbBlob, width: full.width, height: full.height }
}

/** 從相簿選擇的照片：依 EXIF 方向轉正後壓縮 */
export async function processImageFile(file: Blob): Promise<ProcessedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return await encode(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}

/** 相機畫面：已經裁成預覽框看到的範圍 */
export async function processCanvas(canvas: HTMLCanvasElement): Promise<ProcessedImage> {
  return encode(canvas, canvas.width, canvas.height)
}
