export const AVATAR_SOURCE_LIMIT = 2_000_000
export const AVATAR_DATA_LIMIT = 320_000
const rasterTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const avatarData = /^data:image\/(?:jpeg|png|webp);base64,[a-z\d+/]+={0,2}$/i

export function safeAvatar(value: string | undefined) {
  return value && value.length <= AVATAR_DATA_LIMIT && avatarData.test(value) ? value : undefined
}

export async function prepareAvatar(file: File): Promise<string> {
  if (!rasterTypes.has(file.type) || file.size === 0 || file.size > AVATAR_SOURCE_LIMIT) {
    throw new Error('Choose a JPEG, PNG or WebP image under 2 MB.')
  }
  const url = URL.createObjectURL(file)
  try {
    const photo = new Image()
    photo.src = url
    await photo.decode()
    if (!photo.naturalWidth || !photo.naturalHeight) throw new Error('Image has no usable dimensions.')
    const side = Math.min(photo.naturalWidth, photo.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(384, side)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image editor unavailable.')
    context.fillStyle = '#FFFCF5'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
    const result = safeAvatar(canvas.toDataURL('image/jpeg', 0.84))
    if (!result) throw new Error('The cropped picture is too large.')
    return result
  } catch {
    throw new Error('That picture could not be read. Try a smaller JPEG, PNG or WebP.')
  } finally { URL.revokeObjectURL(url) }
}
