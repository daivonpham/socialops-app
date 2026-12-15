import type { ReactNode } from 'react'
import { Progress, Spin } from '../primitives'

/**
 * A sync running behind a statistics screen, shown above its figures so the screen stays usable:
 * what is being fetched, and how many accounts are done when there are several.
 */
export function SyncNotice({
  title,
  description,
  progress,
}: {
  title: ReactNode
  description: ReactNode
  /** Accounts done out of all, with its label, e.g. "1/2 Pages done". */
  progress?: { done: number; total: number; label: string }
}) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-surface px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden
          className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-brand-50"
        >
          <Spin size="sm" indicator="ring" />
        </span>
        <div className="grid min-w-0 gap-[2px]">
          <p className="text-label-md text-text-primary">{title}</p>
          <p className="text-body-sm text-text-secondary">{description}</p>
        </div>
      </div>
      {progress ? (
        <div className="grid shrink-0 gap-1 sm:w-[180px]">
          <span className="text-caption text-text-secondary">{progress.label}</span>
          <Progress percent={(progress.done / progress.total) * 100} ariaLabel={progress.label} />
        </div>
      ) : null}
    </section>
  )
}
