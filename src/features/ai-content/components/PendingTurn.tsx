import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fileKindOf } from '@/shared/lib/openFile'
import { IconFileText, IconPlaySolid, Spin } from '@/shared/ui'
import { turnDuration } from '../model/turnTime'
import { AiWorking } from './AiGenerationProgress'
import type { Attachment } from './ComposerAttachments'

/**
 * A request sent before its files finished uploading. It shows in the chat at once, like a sent
 * message, and goes to the AI when the last file is up; the line under it counts the wait.
 */
export function PendingTurn({
  text,
  templateName,
  files,
  startedAt,
}: {
  text: string
  templateName?: string
  files: Attachment[]
  startedAt: number
}) {
  const { t, i18n } = useTranslation('aiContent')
  const uploading = files.some((file) => file.status === 'uploading')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const duration = turnDuration(
    new Date(startedAt).toISOString(),
    new Date(Math.max(now, startedAt)).toISOString(),
    i18n.resolvedLanguage ?? 'vi-VN',
  )
  const label = uploading ? t('chat.uploading') : t('progress.queued')

  return (
    <li className="grid gap-8">
      <div className="flex flex-col items-end gap-2">
        {files.length ? (
          <ul className="flex flex-wrap justify-end gap-2" aria-label={t('attach.list')}>
            {files.map((file) => {
              const kind = fileKindOf(file.file.name, file.mimeType)
              return (
                <li key={file.id} className="relative">
                  {kind === 'image' ? (
                    <img
                      src={file.previewUrl}
                      alt={file.file.name}
                      className="size-[56px] rounded-lg border border-border-subtle object-cover"
                    />
                  ) : kind === 'video' ? (
                    <div
                      title={file.file.name}
                      className="relative h-[96px] w-[56px] overflow-hidden rounded-lg border border-border-subtle bg-neutral-900"
                    >
                      <video
                        src={`${file.previewUrl}#t=0.1`}
                        muted
                        playsInline
                        preload="metadata"
                        aria-label={file.file.name}
                        className="size-full object-cover"
                      />
                      <IconPlaySolid
                        aria-hidden
                        className="pointer-events-none absolute start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-icon-md text-text-inverse drop-shadow"
                      />
                    </div>
                  ) : (
                    <div
                      title={file.file.name}
                      className="flex h-[56px] max-w-[200px] items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface px-3 text-body-sm text-text-secondary"
                    >
                      <IconFileText aria-hidden className="shrink-0 text-icon-md text-ai-500" />
                      <span className="truncate">{file.file.name}</span>
                    </div>
                  )}
                  {file.status === 'uploading' ? (
                    <span
                      role="status"
                      aria-label={t('attach.uploading', { name: file.file.name })}
                      className="absolute inset-0 flex items-center justify-center rounded-lg bg-bg-surface/60"
                    >
                      <Spin size="sm" />
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}
        <div className="max-w-[80%] rounded-xl rounded-ee-sm bg-ai-100 px-4 py-3 text-body-sm whitespace-pre-wrap text-text-primary">
          {templateName ? (
            <span className="mb-1 block text-label-sm text-ai-700">{templateName}</span>
          ) : null}
          {text}
        </div>
      </div>
      <AiWorking label={duration ? `${label} · ${duration}` : label} />
    </li>
  )
}
