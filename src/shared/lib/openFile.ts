export type FileKind = 'image' | 'video' | 'pdf' | 'word' | 'excel' | 'text' | 'other'

const KIND_BY_EXTENSION: Record<string, FileKind> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  gif: 'image',
  mp4: 'video',
  mov: 'video',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  xls: 'excel',
  xlsx: 'excel',
  csv: 'excel',
  txt: 'text',
}

export const fileExtensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/** By extension first, since browsers often leave the type of Office files empty. */
export function fileKindOf(name: string, mimeType = ''): FileKind {
  const byExtension = KIND_BY_EXTENSION[fileExtensionOf(name)]
  if (byExtension) return byExtension
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('video/')) return 'video'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType.startsWith('text/')) return 'text'
  return 'other'
}

/** Online viewers fetch the file themselves, so they only work for a public web address. */
const isWebUrl = (url: string): boolean => /^https?:\/\//i.test(url)

function openInNewTab(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}

function download(url: string, name: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  link.click()
}

/**
 * Opens a non-image file the way its kind reads best: PDF and text in a new tab, Word in Google
 * Docs Viewer, Excel in Office Online. A file not on the web yet (a `blob:` URL picked in this
 * browser) cannot reach those viewers, so Word, Excel and unknown kinds are downloaded instead.
 * Images are shown with the image preview, not here.
 */
export function openFile({
  url,
  name,
  mimeType,
}: {
  url: string
  name: string
  mimeType?: string
}) {
  const kind = fileKindOf(name, mimeType)
  if (kind === 'pdf' || kind === 'text' || kind === 'image') return openInNewTab(url)
  if (kind === 'word' && isWebUrl(url))
    return openInNewTab(
      `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`,
    )
  if (kind === 'excel' && isWebUrl(url))
    return openInNewTab(
      `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`,
    )
  download(url, name)
}

/**
 * Saves a file made in this browser. On a phone it opens the share sheet, whose "Save image" puts a
 * picture in the photo library, where banking apps look; a plain download would end up in Files.
 */
export async function saveLocalFile(file: File): Promise<void> {
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  download(url, file.name)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Saves a file under its name. A signed storage link is on another origin, where the browser
 * ignores `download`, so the bytes are fetched first (the bucket allows GET from the app); if that
 * fails, the file opens in a new tab, where it can still be saved.
 */
export async function saveFile(url: string, name: string): Promise<void> {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Download failed: ${response.status}`)
    const blob = await response.blob()
    const local = URL.createObjectURL(blob)
    try {
      download(local, name)
    } finally {
      // After the click has started the save.
      window.setTimeout(() => URL.revokeObjectURL(local), 1000)
    }
  } catch {
    openInNewTab(url)
  }
}
