import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { fileExtensionOf, fileKindOf, openFile } from '@/shared/lib/openFile'
import {
  IconAttach,
  Button,
  IconClose,
  IconEdit,
  IconRefresh,
  Image,
  ImagePreviewGroup,
  Modal,
  Spin,
  Textarea,
  Tooltip,
  useToast,
  VideoThumbnail,
} from '@/shared/ui'
import { releaseAiAttachment, uploadAiAttachment, type AiAttachment } from '../api'

/** Per request, clips included (product owner, 2026-11-30). */
export const ATTACHMENTS_MAX = 10
const FILE_MAX_BYTES = 10 * 1024 * 1024
/** A clip for the AI to edit. */
const VIDEO_MAX_BYTES = 200 * 1024 * 1024

/** The types the API accepts, by extension: browsers often leave Office types empty. */
const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
}
/**
 * Old binary Office files: their text cannot be read, so they are turned away with a way out. The
 * picker still offers them, or they would just look greyed out with no reason given.
 */
const OLD_OFFICE = new Set(['doc', 'xls'])
/**
 * Pasted text this long goes in as a text file shown as a card, as Claude and ChatGPT do: the
 * request box stays readable, and the AI reads it as a document (up to 20,000 characters a turn).
 */
export const PASTE_AS_FILE_MIN_CHARS = 1000
export const PASTE_AS_FILE_MIN_LINES = 15
/** What one field of the request takes (the API's `brief` limit). */
export const REQUEST_TEXT_MAX = 2000

/** Whether pasted text becomes a card: long, many lines, or more than the box can still take. */
export function pastesAsFile(
  text: string,
  alreadyTyped: number,
  boxMax: number = REQUEST_TEXT_MAX,
): boolean {
  if (!text.trim()) return false
  return (
    text.length >= PASTE_AS_FILE_MIN_CHARS ||
    text.split('\n').length >= PASTE_AS_FILE_MIN_LINES ||
    alreadyTyped + text.length > boxMax
  )
}

/** Whether a file of the chat is text the customer pasted, by the name it was given here. */
export const isPastedFile = (name: string): boolean => /^pasted-\d{14}\.txt$/u.test(name)

/** A text file of pasted text, named like a pasted screenshot. */
function pastedFile(text: string): File {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  return new File([text], `pasted-${stamp}.txt`, { type: 'text/plain', lastModified: Date.now() })
}

/** What a composer takes, and where its files go. */
export type AttachmentRules = {
  max: number
  /** The types it takes, by extension. */
  types: Record<string, string>
  fileMaxBytes: number
  videoMaxBytes: number
  upload: (
    brandId: string,
    file: File,
    mimeType: string,
    signal: AbortSignal,
  ) => Promise<AiAttachment>
  release: (brandId: string, attachmentId: string) => Promise<void>
}

/** The content AI's composer. */
const CONTENT_RULES: AttachmentRules = {
  max: ATTACHMENTS_MAX,
  types: MIME_BY_EXTENSION,
  fileMaxBytes: FILE_MAX_BYTES,
  videoMaxBytes: VIDEO_MAX_BYTES,
  upload: (brandId, file, mimeType, signal) =>
    uploadAiAttachment(brandId, file, mimeType, { signal }),
  release: releaseAiAttachment,
}

const acceptOf = (types: Record<string, string>) =>
  [...Object.keys(types), ...OLD_OFFICE].map((extension) => `.${extension}`).join(',')

export type Attachment = {
  id: string
  file: File
  mimeType: string
  /** Object URL of the picked file, shown until the uploaded copy is ready. */
  previewUrl: string
  status: 'uploading' | 'ready' | 'failed'
  uploaded?: AiAttachment
  /** The chat whose waiting request it was sent with: shown there, no longer in the composer. */
  heldBy?: string
  /** Text the customer pasted, sent as this text file and shown as a card they can edit. */
  pasted?: string
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/**
 * Files pasted into the composer, e.g. a screenshot. A pasted picture often comes without a usable
 * name, so it gets one from its type and the time; files copied from a folder keep theirs.
 */
export function filesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) return []
  const files = Array.from(data.files).length
    ? Array.from(data.files)
    : Array.from(data.items)
        .filter((item) => item.kind === 'file')
        .flatMap((item) => item.getAsFile() ?? [])
  return files.map((file, index) => {
    if (MIME_BY_EXTENSION[fileExtensionOf(file.name)]) return file
    const extension = EXTENSION_BY_MIME[file.type]
    if (!extension) return file
    const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
    const suffix = files.length > 1 ? `-${index + 1}` : ''
    return new File([file], `pasted-${stamp}${suffix}.${extension}`, {
      type: file.type,
      lastModified: Date.now(),
    })
  })
}

const sameFile = (a: File, b: File): boolean =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

/**
 * Files picked in the composer, each uploaded as soon as it is picked. Removing one stops its
 * upload and lets the API delete it; closing the composer does the same for those not sent. Sent
 * files belong to the chat from then on, and go when it does.
 */
export function useAttachments(brandId: string, rules: AttachmentRules = CONTENT_RULES) {
  const { t } = useTranslation('aiContent')
  const toast = useToast()
  const errorMessage = useApiErrorMessage('aiContent')
  const [items, setItems] = useState<Attachment[]>([])
  const itemsRef = useRef(items)
  itemsRef.current = items
  const uploads = useRef(new Map<string, AbortController>())

  const patch = (id: string, change: Partial<Attachment>) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)))

  const upload = (item: Attachment) => {
    const controller = new AbortController()
    uploads.current.set(item.id, controller)
    patch(item.id, { status: 'uploading' })
    rules
      .upload(brandId, item.file, item.mimeType, controller.signal)
      .then((uploaded) => patch(item.id, { status: 'ready', uploaded }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        patch(item.id, { status: 'failed' })
        toast.error({
          title: errorMessage(error, t('attach.uploadError', { name: item.file.name })),
        })
      })
      .finally(() => uploads.current.delete(item.id))
  }

  const discard = (item: Attachment) => {
    uploads.current.get(item.id)?.abort()
    if (item.uploaded) void rules.release(brandId, item.uploaded.id).catch(() => undefined)
    URL.revokeObjectURL(item.previewUrl)
  }

  useEffect(
    () => () => itemsRef.current.forEach(discard),
    // Runs once, on close; `discard` only reads refs and the Brand of this composer.
    [],
  )

  const add = (files: File[]) => {
    // Files of requests still on their way do not count: the composer has its own.
    const current = itemsRef.current.filter((item) => !item.heldBy)
    const fresh = files.filter((file) => !current.some((item) => sameFile(item.file, file)))
    const known = fresh.filter((file) => rules.types[fileExtensionOf(file.name)])
    const fitting = known.filter(
      (file) =>
        file.size <=
        (rules.types[fileExtensionOf(file.name)]!.startsWith('video/')
          ? rules.videoMaxBytes
          : rules.fileMaxBytes),
    )
    const room = Math.max(rules.max - current.length, 0)
    const taken = fitting.slice(0, room)
    const old = fresh.filter((file) => OLD_OFFICE.has(fileExtensionOf(file.name)))
    if (old.length) toast.warning({ title: t('attach.oldOffice') })
    if (known.length + old.length < fresh.length) toast.warning({ title: t('attach.unsupported') })
    if (fitting.length < known.length) toast.warning({ title: t('attach.tooLarge') })
    if (taken.length < fitting.length)
      toast.warning({ title: t('attach.tooMany', { count: rules.max }) })
    if (!taken.length) return
    const added: Attachment[] = taken.map((file) => ({
      id: crypto.randomUUID(),
      file,
      mimeType: rules.types[fileExtensionOf(file.name)]!,
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
    }))
    setItems([...itemsRef.current, ...added])
    added.forEach(upload)
  }

  /** Pasted text, as a text file that uploads like any other. */
  const addPasted = (text: string) => {
    const current = itemsRef.current
    if (current.filter((item) => !item.heldBy).length >= rules.max) {
      toast.warning({ title: t('attach.tooMany', { count: rules.max }) })
      return
    }
    const file = pastedFile(text)
    if (file.size > rules.fileMaxBytes) {
      toast.warning({ title: t('attach.tooLarge') })
      return
    }
    const item: Attachment = {
      id: crypto.randomUUID(),
      file,
      mimeType: 'text/plain',
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
      pasted: text,
    }
    setItems([...current, item])
    upload(item)
  }

  /** Pasted text the customer changed: the old file goes, the new one takes its place. */
  const editPasted = (id: string, text: string) => {
    const old = itemsRef.current.find((entry) => entry.id === id)
    if (!old || old.pasted === text) return
    discard(old)
    const file = pastedFile(text)
    const item: Attachment = {
      id: crypto.randomUUID(),
      file,
      mimeType: 'text/plain',
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
      pasted: text,
    }
    const next = itemsRef.current.map((entry) => (entry.id === id ? item : entry))
    itemsRef.current = next
    setItems(next)
    upload(item)
  }

  const remove = (id: string) => {
    const item = itemsRef.current.find((entry) => entry.id === id)
    if (item) discard(item)
    setItems((current) => current.filter((entry) => entry.id !== id))
  }

  const retry = (id: string) => {
    const item = itemsRef.current.find((entry) => entry.id === id)
    if (item?.status === 'failed') upload(item)
  }

  const composer = items.filter((item) => !item.heldBy)

  return {
    /** Every file, held ones included; changes whenever one does. */
    all: items,
    items: composer,
    add,
    addPasted,
    editPasted,
    remove,
    retry,
    full: composer.length >= rules.max,
    /** Drops every file still in the composer, e.g. when another chat opens. */
    clear: () => {
      itemsRef.current.filter((item) => !item.heldBy).forEach(discard)
      setItems((current) => current.filter((item) => item.heldBy))
    },
    failed: composer.some((item) => item.status === 'failed'),
    /** Sent: the files leave the composer and finish uploading under the message in that chat. */
    hold: (chat: string) =>
      setItems((current) =>
        current.map((item) => (item.heldBy ? item : { ...item, heldBy: chat })),
      ),
    /** The request could not go: its files come back to the composer as they are. */
    restoreHeld: (chat: string) =>
      setItems((current) =>
        current.map((item) => (item.heldBy === chat ? { ...item, heldBy: undefined } : item)),
      ),
    /** The request was sent; its files belong to the chat from now on. */
    consumeHeld: (chat: string) => {
      itemsRef.current
        .filter((item) => item.heldBy === chat)
        .forEach((item) => URL.revokeObjectURL(item.previewUrl))
      setItems((current) => current.filter((item) => item.heldBy !== chat))
    },
    heldBy: (chat: string) => items.filter((item) => item.heldBy === chat),
  }
}

/** Badge colour by file kind; anything unknown stays neutral. */
const BADGE_TONE: Partial<Record<ReturnType<typeof fileKindOf>, string>> = {
  pdf: 'bg-error-600',
  word: 'bg-info-700',
  excel: 'bg-success-700',
}

/** A page with a folded corner and the file type on a coloured tag, e.g. "PDF". */
function FileTypeIcon({ name }: { name: string }) {
  const extension = fileExtensionOf(name)
  return (
    <span className="relative block h-[38px] w-[34px]">
      <svg
        viewBox="0 0 38 44"
        fill="none"
        aria-hidden
        className="absolute end-0 top-0 h-full w-[28px] text-neutral-300"
      >
        <path
          d="M5 1.5h16.5L30.5 10.5v28a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4v-33a4 4 0 0 1 4-4Z"
          transform="translate(1 0)"
          fill="currentColor"
          className="text-bg-surface"
        />
        <path
          d="M5 1.5h16.5L30.5 10.5v28a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4v-33a4 4 0 0 1 4-4Z M22.5 1.5v6a3 3 0 0 0 3 3h5"
          transform="translate(1 0)"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      {extension ? (
        <span
          className={`absolute start-0 bottom-[6px] rounded-sm px-1 text-[9px] leading-[12px] font-bold text-text-inverse uppercase ${BADGE_TONE[fileKindOf(name)] ?? 'bg-neutral-600'}`}
        >
          {extension.slice(0, 4)}
        </span>
      ) : null}
    </span>
  )
}

/** The paperclip: opens the file picker. */
export function AttachButton({
  disabled,
  onPick,
  rules = CONTENT_RULES,
}: {
  disabled: boolean
  onPick: (files: File[]) => void
  rules?: AttachmentRules
}) {
  const { t } = useTranslation('aiContent')
  const input = useRef<HTMLInputElement>(null)
  const label = disabled ? t('attach.full', { count: rules.max }) : t('attach.add')
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={acceptOf(rules.types)}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          onPick(Array.from(event.target.files ?? []))
          // Cleared so the same file can be picked again after removing it.
          event.target.value = ''
        }}
      />
      <Tooltip title={label}>
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="flex size-[36px] items-center justify-center rounded-lg text-icon-md text-text-secondary transition-colors hover:bg-bg-surface-subtle hover:text-ai-600 focus-visible:focus-ring disabled:cursor-not-allowed disabled:text-text-disabled disabled:hover:bg-transparent"
        >
          <IconAttach aria-hidden />
        </button>
      </Tooltip>
    </>
  )
}

/** Over a tile while it uploads, or after it failed. */
function TileState({ item, onRetry }: { item: Attachment; onRetry: () => void }) {
  const { t } = useTranslation('aiContent')
  if (item.status === 'uploading')
    return (
      <span
        role="status"
        aria-label={t('attach.uploading', { name: item.file.name })}
        className="absolute inset-0 flex items-center justify-center rounded-lg bg-bg-surface/75"
      >
        <Spin size="sm" />
      </span>
    )
  if (item.status === 'failed')
    return (
      <button
        type="button"
        onClick={onRetry}
        aria-label={t('attach.retry', { name: item.file.name })}
        title={t('attach.retry', { name: item.file.name })}
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg border border-error-500 bg-error-50/90 text-error-700 focus-visible:focus-ring"
      >
        <IconRefresh aria-hidden className="text-icon-md" />
        <span className="text-[10px] leading-[14px] font-medium">{t('attach.retryShort')}</span>
      </button>
    )
  return null
}

/** Tiles above the text: a picture for images, an icon and the name for files. */
export function AttachmentList({
  items,
  onRemove,
  onRetry,
  onEditPasted,
}: {
  items: Attachment[]
  onRemove: (id: string) => void
  onRetry: (id: string) => void
  /** Lets the customer change pasted text; without it, a card only shows it. */
  onEditPasted?: (id: string, text: string) => void
}) {
  const { t } = useTranslation('aiContent')
  const [editing, setEditing] = useState<Attachment | null>(null)
  if (!items.length) return null
  return (
    <ImagePreviewGroup>
      <ul className="mb-3 flex flex-wrap gap-3" aria-label={t('attach.list')}>
        {items.map((item) => {
          const ready = item.status === 'ready'
          const url = item.uploaded?.url ?? item.previewUrl
          return (
            <li
              key={item.id}
              className={`group relative ${item.pasted !== undefined ? 'w-[160px]' : 'w-[72px]'}`}
            >
              {item.pasted !== undefined ? (
                <PastedCard
                  text={item.pasted}
                  onEdit={onEditPasted ? () => setEditing(item) : undefined}
                />
              ) : fileKindOf(item.file.name, item.mimeType) === 'video' ? (
                // The local copy plays here, with no second download.
                <VideoThumbnail
                  src={item.previewUrl}
                  name={item.file.name}
                  className="size-[72px] rounded-lg border border-border-subtle"
                />
              ) : fileKindOf(item.file.name, item.mimeType) === 'image' ? (
                <div className="size-[72px] overflow-hidden rounded-lg border border-border-subtle bg-bg-surface-subtle">
                  <Image
                    // The local copy stays on screen: same picture, no second download.
                    src={item.previewUrl}
                    alt={item.file.name}
                    wrapperClassName="!block size-full [&_.ant-image-mask]:!hidden"
                    className="!size-full cursor-pointer object-cover"
                    preview={ready}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  title={item.file.name}
                  disabled={!ready}
                  aria-label={t('attach.open', { name: item.file.name })}
                  onClick={() => openFile({ url, name: item.file.name, mimeType: item.mimeType })}
                  className="flex size-[72px] flex-col items-center justify-center gap-1 rounded-lg border border-border-subtle bg-bg-surface-subtle px-1 pt-1 transition-colors hover:border-ai-300 focus-visible:focus-ring disabled:cursor-default disabled:hover:border-border-subtle"
                >
                  <FileTypeIcon name={item.file.name} />
                  <span className="w-full truncate text-center text-[10px] leading-[14px] text-text-secondary">
                    {item.file.name}
                  </span>
                </button>
              )}
              <TileState item={item} onRetry={() => onRetry(item.id)} />
              <button
                type="button"
                aria-label={t('attach.remove', { name: item.file.name })}
                onClick={() => onRemove(item.id)}
                // Shown on hover or keyboard focus; always shown where there is no hover (touch).
                className="absolute -end-[6px] -top-[6px] flex size-[18px] items-center justify-center rounded-full border border-border-subtle bg-bg-surface text-[10px] text-text-primary opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:focus-ring [@media(hover:none)]:opacity-100"
              >
                <IconClose aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      {editing && onEditPasted ? (
        <PastedTextModal
          text={editing.pasted ?? ''}
          onClose={() => setEditing(null)}
          onSave={(text) => {
            onEditPasted(editing.id, text)
            setEditing(null)
          }}
        />
      ) : null}
    </ImagePreviewGroup>
  )
}

/** Pasted text as a card: its first lines, a "Pasted" tag and a way to edit it. */
export function PastedCard({ text, onEdit }: { text: string; onEdit?: () => void }) {
  const { t } = useTranslation('aiContent')
  return (
    <div className="flex h-[72px] w-[160px] flex-col justify-between rounded-lg border border-border-subtle bg-bg-surface-subtle p-2">
      <p className="line-clamp-2 text-[11px] leading-[15px] break-words text-text-secondary">
        {text}
      </p>
      <div className="flex items-center justify-between">
        <span className="rounded-sm border border-border-subtle px-1 text-[9px] leading-[14px] font-bold text-text-tertiary uppercase">
          {t('attach.pasted')}
        </span>
        {onEdit ? (
          <button
            type="button"
            aria-label={t('attach.editPasted')}
            title={t('attach.editPasted')}
            onClick={onEdit}
            className="flex size-[22px] items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-bg-surface hover:text-ai-600 focus-visible:focus-ring"
          >
            <IconEdit aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  )
}

/**
 * The whole pasted text: to change before sending, or, once sent (no `onSave`), only to read.
 * `text` is null while a sent text is still loading.
 */
export function PastedTextModal({
  text,
  failed = false,
  onClose,
  onSave,
}: {
  text: string | null
  failed?: boolean
  onClose: () => void
  onSave?: (text: string) => void
}) {
  const { t } = useTranslation('aiContent')
  const [value, setValue] = useState(text ?? '')
  if (!onSave) {
    return (
      <Modal
        open
        title={t('attach.pastedTitle')}
        headerDescription={
          text !== null ? t('attach.pastedLines', { count: text.split('\n').length }) : undefined
        }
        width={720}
        onClose={onClose}
        footer={
          <div className="flex justify-end">
            <Button onClick={onClose}>{t('modal.close')}</Button>
          </div>
        }
      >
        {failed ? (
          <p className="text-sm text-text-secondary">{t('attach.pastedFailed')}</p>
        ) : text === null ? (
          <div className="flex justify-center py-10">
            <Spin />
          </div>
        ) : (
          <pre className="app-scrollbar max-h-[60vh] overflow-auto rounded-lg border border-border-subtle bg-bg-surface-subtle p-4 font-sans text-sm leading-6 break-words whitespace-pre-wrap text-text-primary">
            {text}
          </pre>
        )}
      </Modal>
    )
  }
  return (
    <Modal
      open
      title={t('attach.pastedTitle')}
      width={720}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{t('attach.pastedCancel')}</Button>
          <Button variant="primary" disabled={!value.trim()} onClick={() => onSave(value)}>
            {t('attach.pastedSave')}
          </Button>
        </div>
      }
    >
      <Textarea
        aria-label={t('attach.pastedTitle')}
        className="app-scrollbar"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        autoSize={{ minRows: 10, maxRows: 20 }}
      />
    </Modal>
  )
}

/** Text the customer pasted, as the card it was in the composer; it opens to read in a modal. */
export function PastedHistoryCard({ url, name }: { url: string; name: string }) {
  const { t } = useTranslation('aiContent')
  const [text, setText] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let current = true
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.text()
      })
      .then((body) => current && setText(body))
      // The card still shows; the modal says the text could not be loaded.
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [url])
  return (
    <>
      <button
        type="button"
        aria-label={t('attach.open', { name })}
        onClick={() => setOpen(true)}
        className="block rounded-lg text-start focus-visible:focus-ring"
      >
        <PastedCard text={text?.slice(0, 400) || t('attach.pasted')} />
      </button>
      {open ? <PastedTextModal text={text} failed={failed} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
