import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { NoticeAlert, SyncNotice } from '@/shared/ui'
import { useFacebookSyncStatus, type FacebookSyncStatusDto } from '../api'
import { persistentSyncIssues } from '../model/sync-issues'
import { syncProgress } from '../model/sync-progress'

type SyncPage = FacebookSyncStatusDto['pages'][number]

/** The Pages a screen shows: all of them, or those in `pageIds`. */
function scoped(pages: SyncPage[], pageIds?: readonly string[]): SyncPage[] {
  return pageIds ? pages.filter((page) => pageIds.includes(page.pageId)) : pages
}

function useListFormat() {
  const { t, i18n } = useTranslation('facebook')
  return (names: string[]) =>
    new Intl.ListFormat(i18n.resolvedLanguage, { type: 'conjunction' }).format(
      names.length > 3
        ? [...names.slice(0, 3), t('sync.morePages', { count: names.length - 3 })]
        : names,
    )
}

const NON_DATA_KEYS = new Set(['integration', 'sync', 'available-pages'])

/**
 * Overview/Analytics read locally synced data. This hook refetches those reads whenever
 * the Brand's sync finishes, so new figures appear without a manual reload.
 */
function useRefreshOnSync(brandId: string) {
  const client = useQueryClient()
  const status = useFacebookSyncStatus(brandId)
  const previous = useRef<string | null>(null)
  const marker = status.data ? `${status.data.lastSyncedAt}|${status.data.syncing}` : null

  useEffect(() => {
    if (!marker) return
    if (previous.current !== null && previous.current !== marker) {
      void client.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'facebook' &&
          query.queryKey[1] === brandId &&
          !NON_DATA_KEYS.has(String(query.queryKey[2])),
      })
    }
    previous.current = marker
  }, [brandId, client, marker])

  return status
}

/**
 * Sync notices for the Pages a screen shows: a full sync still running, and syncs that keep
 * failing. The screen stays usable throughout, right after connecting too: its figures fill in
 * on their own as the sync goes (useRefreshOnSync), so nobody has to wait on it.
 */
export function FacebookSyncBanner({
  brandId,
  pageIds,
}: {
  brandId: string
  pageIds?: readonly string[]
}) {
  const { t, i18n } = useTranslation('facebook')
  const listFormat = useListFormat()
  const { data } = useRefreshOnSync(brandId)
  if (!data) return null
  const pages = scoped(data.pages, pageIds)
  const progress = syncProgress(pages)
  // Still without their first month; the others have it and are fetching older months.
  const pending = progress.syncing.filter((page) => !page.lastSyncedAt)
  // The figures reach back to the latest start among them: older days are still coming.
  const historySince = progress.syncing
    .map((page) => page.historyStartAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)
  const failing = persistentSyncIssues(pages)
  const rateLimitedOnly = failing.every((page) => page.status === 'rate_limited')
  const pageList = listFormat(failing.map((page) => page.name))

  return (
    <>
      {progress.syncing.length ? (
        <SyncNotice
          title={
            progress.firstSync
              ? t('initialSync.title')
              : pending.length
                ? t('initialSync.bannerTitle', {
                    pages: listFormat(pending.map((page) => page.name)),
                  })
                : t('initialSync.historyTitle', {
                    pages: listFormat(progress.syncing.map((page) => page.name)),
                  })
          }
          description={
            progress.firstSync
              ? t('initialSync.description')
              : pending.length || !historySince
                ? t('initialSync.bannerDescription')
                : t('initialSync.historyDescription', {
                    date: formatDate(historySince, i18n.resolvedLanguage),
                  })
          }
          progress={
            progress.firstSync && pages.length > 1
              ? {
                  done: progress.done,
                  total: pages.length,
                  label: t('initialSync.progress', { done: progress.done, total: pages.length }),
                }
              : undefined
          }
        />
      ) : null}
      {failing.length ? (
        <NoticeAlert
          noticeKey={`facebook-sync:${rateLimitedOnly ? 'limited' : 'failed'}:${failing.map((item) => item.pageId).join()}`}
          tone="warning"
          title={
            rateLimitedOnly
              ? t('sync.rateLimitedTitle', { count: failing.length })
              : t('sync.issueTitle', { count: failing.length })
          }
          description={
            rateLimitedOnly
              ? t('sync.rateLimitedDescription', { pages: pageList })
              : t('sync.issueDescription', { pages: pageList })
          }
        />
      ) : null}
    </>
  )
}
