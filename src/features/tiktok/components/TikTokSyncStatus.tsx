import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { CodedError } from '@/shared/api/errors'
import { formatDate } from '@/shared/i18n'
import { NoticeAlert, SyncNotice } from '@/shared/ui'
import type { TikTokAccountDto } from '../api'

const NON_DATA_KEYS = new Set(['integration', 'creator-info'])

/**
 * The screens read locally synced figures. Whenever an account finishes a sync, the figures are
 * fetched again so new data appears without a reload.
 */
export function useRefreshOnTikTokSync(brandId: string, accounts: TikTokAccountDto[]) {
  const client = useQueryClient()
  const previous = useRef<string | null>(null)
  const marker = accounts.map((account) => account.sync.lastSyncedAt ?? '').join('|')
  useEffect(() => {
    if (previous.current !== null && previous.current !== marker) {
      void client.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'tiktok' &&
          query.queryKey[1] === brandId &&
          !NON_DATA_KEYS.has(String(query.queryKey[2])),
      })
    }
    previous.current = marker
  }, [brandId, client, marker])
}

/**
 * Notices for the accounts on screen: accounts not synced yet, syncs that keep failing, and that
 * daily figures only exist from the day SocialOps began recording them (TikTok keeps no history).
 * The screen stays usable while an account syncs; its figures fill in on their own.
 */
export function TikTokSyncBanner({ accounts }: { accounts: TikTokAccountDto[] }) {
  const { t, i18n } = useTranslation('tiktok')
  const errorMessage = useApiErrorMessage('tiktok')
  const failing = accounts.filter(
    (account) => account.sync.status === 'failed' && account.sync.failureCount >= 2,
  )
  const history = accounts
    .map((account) => account.sync.historyStartAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)
  // Only worth saying while the history is younger than the longest quick range.
  const recent = history && Date.now() - Date.parse(history) < 90 * 86_400_000

  const done = accounts.filter((account) => account.sync.lastSyncedAt).length

  return (
    <>
      {done < accounts.length ? (
        <SyncNotice
          title={t('sync.firstTitle')}
          description={t('sync.firstDescription')}
          progress={
            accounts.length > 1
              ? {
                  done,
                  total: accounts.length,
                  label: t('sync.progress', { done, total: accounts.length }),
                }
              : undefined
          }
        />
      ) : null}
      {failing.length ? (
        <NoticeAlert
          noticeKey={`tiktok-sync:${failing[0]!.sync.lastErrorCode}:${failing.map((item) => item.id).join()}`}
          tone="warning"
          title={t('sync.failedTitle', { count: failing.length })}
          description={t('sync.failedDescription', {
            error: errorMessage(
              new CodedError(failing[0]!.sync.lastErrorCode ?? 'TIKTOK_REQUEST_FAILED'),
              t('common.loadError'),
            ),
          })}
        />
      ) : null}
      {recent ? (
        <NoticeAlert
          noticeKey={`tiktok-history:${history}`}
          tone="info"
          title={t('sync.historyNote', { date: formatDate(history, i18n.resolvedLanguage) })}
        />
      ) : null}
    </>
  )
}
