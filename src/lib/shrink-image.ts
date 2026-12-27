'use client'

const MAX_CHARS = 580_000 // the server takes up to 600,000

/** Makes a chosen picture small enough to store, and returns it as a data URL. */
export async function shrinkImage(file: File, maxSide = 1600): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Please choose a JPG, PNG, WebP or GIF picture.')
  if (file.size > 25_000_000) throw new Error('That picture is over 25 MB. Please choose a smaller one.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => { throw new Error('We couldn\'t open that picture. Please try another one.') })
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('This browser can\'t prepare pictures. Please try another one.')
    for (let side = maxSide; side >= 200; side = Math.round(side * 0.75)) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      // WebP keeps see-through logos; browsers that can't write it give PNG instead
      const webp = canvas.toDataURL('image/webp', 0.85)
      if (webp.startsWith('data:image/webp') && webp.length <= MAX_CHARS) return webp
      if (!webp.startsWith('data:image/webp')) {
        const other = file.type === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.85) : webp
        if (other.length <= MAX_CHARS) return other
      }
    }
    throw new Error('We couldn\'t make that picture small enough. Please try another one.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
