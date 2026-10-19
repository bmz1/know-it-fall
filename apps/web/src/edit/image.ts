import { MAX_QUESTION_IMAGE_BYTES, MAX_QUESTION_IMAGE_SIDE } from "@kif/protocol"

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that image"))), "image/jpeg", quality),
  )

/**
 * Shrinks a picked photo to fit the TV and re-encodes it as JPEG, so uploads
 * stay small whatever the phone or camera produced (HEIC, huge PNGs, EXIF rotation).
 */
export const shrinkImage = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("That file isn't an image this browser can read")
  })
  const scale = Math.min(1, MAX_QUESTION_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext("2d")!
  // JPEG has no transparency; a transparent PNG gets a white background instead of black.
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await toJpeg(canvas, quality)
    if (blob.size <= MAX_QUESTION_IMAGE_BYTES) return blob
  }
  throw new Error("That image is too detailed, try a smaller one")
}

/** Uploads a question image for a set; resolves to the key to put on the question. */
export const uploadImage = async (setId: string, file: File): Promise<string> => {
  const body = await shrinkImage(file)
  const res = await fetch(`/api/sets/${setId}/images`, {
    method: "POST",
    headers: { "Content-Type": body.type },
    body,
  })
  const json = (await res.json().catch(() => null)) as { image?: string; error?: string } | null
  if (!res.ok || !json?.image) throw new Error(json?.error ?? `Upload failed (${res.status})`)
  return json.image
}
