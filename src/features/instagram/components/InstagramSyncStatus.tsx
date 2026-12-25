import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CodedError } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDate } from '@/shared/i18n'
import { NoticeAlert, SyncNotice } from '@/shared/ui'
import type { InstagramAccountDto } from '../api'

const DATA_KEYS = new Set(['dashboard', 'media', 'media-detail'])

/** Fetches the figures again whenever an account finishes a sync, so they appear on their own. */
export function useRefreshOnInstagramSync(brandId: string, accounts: InstagramAccountDto[]) {
  const client = useQueryClient()
  const previous = useRef<string | null>(null)
  const marker = accounts.map((account) => account.sync.lastSyncedAt ?? '').join('|')
  useEffect(() => {
    if (previous.current !== null && previous.current !== marker) {
      void client.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'instagram' &&
          query.queryKey[1] === brandId &&
          DATA_KEYS.has(String(query.queryKey[2])),
      })
    }
    previous.current = marker
  }, [brandId, client, marker])
}

/** Notices for the accounts on screen: the first sync, missing figures, failing syncs, history. */
export function InstagramSyncBanner({ accounts }: { accounts: InstagramAccountDto[] }) {
  const { t, i18n } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const working = accounts.filter(
    (account) => account.health === 'connected' || account.health === 'token_expiring',
  )
  const failing = working.filter((account) => account.sync.status === 'failed')
  const blind = working.filter((account) => !account.canReadInsights)
  const waiting = working.filter(
    (account) => !account.sync.lastSyncedAt && account.sync.status !== 'failed',
  )
  const history = accounts
    .map((account) => account.sync.historyStartAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)
  // Only worth saying while the history is younger than the longest quick range.
  const recent = history && Date.now() - Date.parse(history) < 90 * 86_400_000

  return (
    <>
      {waiting.length ? (
        <SyncNotice
          title={t('sync.firstTitle')}
          description={t('sync.firstDescription')}
          progress={
            working.length > 1
              ? {
                  done: working.length - waiting.length,
                  total: working.length,
                  label: t('sync.progress', {
                    done: working.length - waiting.length,
                    total: working.length,
                  }),
                }
              : undefined
          }
        />
      ) : null}
      {blind.length ? (
        <NoticeAlert
          noticeKey={`instagram-insights:${blind.map((item) => item.id).join()}`}
          tone="warning"
          title={t('sync.insightsMissingTitle', {
            names: blind.map((account) => `@${account.username}`).join(', '),
          })}
          description={t('sync.insightsMissingDescription')}
        />
      ) : null}
      {failing.length ? (
        <NoticeAlert
          noticeKey={`instagram-sync:${failing[0]!.sync.lastErrorCode}:${failing.map((item) => item.id).join()}`}
          tone="warning"
          title={t('sync.failedTitle', { count: failing.length })}
          description={t('sync.failedDescription', {
            error: errorMessage(
              new CodedError(failing[0]!.sync.lastErrorCode ?? 'INSTAGRAM_SYNC_FAILED'),
              t('common.loadError'),
            ),
          })}
        />
      ) : null}
      {recent ? (
        <NoticeAlert
          noticeKey={`instagram-history:${history}`}
          tone="info"
          title={t('sync.historyNote', { date: formatDate(history, i18n.resolvedLanguage) })}
        />
      ) : null}
    </>
  )
}
