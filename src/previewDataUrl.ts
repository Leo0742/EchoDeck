const imageDataUrlPattern = /^(data:image\/(?:jpeg|png);base64,)([A-Za-z0-9+/]+={0,2})$/
const rawBase64Pattern = /^[A-Za-z0-9+/]+={0,2}$/

const isCompleteBase64 = (value: string) => value.length % 4 === 0 && rawBase64Pattern.test(value)

export function normalizePreviewDataUrl(value: string | undefined) {
  const preview = value?.trim()
  if (!preview) return undefined
  const dataUrlMatch = preview.match(imageDataUrlPattern)
  if (dataUrlMatch && isCompleteBase64(dataUrlMatch[2])) return preview
  if (isCompleteBase64(preview)) return `data:image/jpeg;base64,${preview}`
  return undefined
}
