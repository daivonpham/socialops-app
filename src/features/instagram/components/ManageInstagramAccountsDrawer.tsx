import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PlanLockedTag, PlanUsageLine } from '@/features/plans'
import { isApiErrorCode } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDate, formatDateTime, type AppLocale } from '@/shared/i18n'
import { formatCompact } from '@/shared/lib/analyticsFormat'
import {
  Avatar,
  Button,
  Drawer,
  IconDisconnect,
  InstagramLogo,
  IconOpen,
  IconPlus,
  IconRefresh,
  Modal,
  StatusTag,
  useToast,
} from '@/shared/ui'
import {
  useDisconnectInstagram,
  useReconnectInstagramAccount,
  useRefreshInstagram,
  type InstagramAccountDto,
  type InstagramIntegrationDto,
} from '../api'
import { orDash } from '../model/format'
import { HEALTH_TONE, needsProfessional } from '../model/health'

/** What a new login cannot fix. */
const NO_LOGIN_ERRORS = [
  'INSTAGRAM_ACCOUNT_NOT_PROFESSIONAL',
  'INSTAGRAM_RATE_LIMITED',
  'INSTAGRAM_UNAVAILABLE',
] as const

/** Every connected Instagram account, its health and its connection actions. */
export function ManageInstagramAccountsDrawer({
  brandId,
  integration,
  isOpen,
  onClose,
  onAddAccount,
  onLogin,
  isLoggingIn,
  canManage,
}: {
  brandId: string
  integration: InstagramIntegrationDto
  isOpen: boolean
  onClose: () => void
  onAddAccount: () => void
  /** A new login, when the access already held does not reach the account. */
  onLogin: () => void
  isLoggingIn: boolean
  /** Connecting and disconnecting; anyone who sees the numbers can still refresh them. */
  canManage: boolean
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const toast = useToast()
  const errorMessage = useApiErrorMessage('instagram')
  const disconnect = useDisconnectInstagram(brandId)
  const reconnect = useReconnectInstagramAccount(brandId)
  const refresh = useRefreshInstagram(brandId)
  const [toDisconnect, setToDisconnect] = useState<InstagramAccountDto | 'all' | null>(null)

  const syncNow = (accountId?: string) =>
    refresh.mutate(accountId, {
      onSuccess: (result) =>
        !result.queued && result.refreshAvailableAt
          ? toast.info({
              title: t('sync.refreshLater', {
                time: formatDateTime(result.refreshAvailableAt, locale),
              }),
            })
          : toast.success({ title: t('sync.refreshed') }),
      onError: (error) => toast.error({ title: errorMessage(error, t('common.loadError')) }),
    })

  // The access already held is checked first; only what a login fixes opens Meta. An expiring
  // access can only be renewed by logging in.
  const reconnectAccount = (account: InstagramAccountDto) =>
    account.health === 'token_expiring' || account.health === 'reconnect_required'
      ? onLogin()
      : reconnect.mutate(account.id, {
          onSuccess: (result) => {
            const now = result.accounts.find((item) => item.id === account.id)
            // The login held never had the permission: only a new one can give it.
            if (now && !(now.canPublish && now.canReadInsights && now.canComment)) onLogin()
            else toast.success({ title: t('health.reconnected', { name: `@${account.username}` }) })
          },
          onError: (error) =>
            isApiErrorCode(error, [...NO_LOGIN_ERRORS])
              ? toast.error({ title: errorMessage(error, t('common.loadError')) })
              : onLogin(),
        })

  const disconnectChosen = () =>
    disconnect.mutate(toDisconnect === 'all' ? undefined : toDisconnect?.id, {
      onSuccess: () => {
        if (toDisconnect === 'all') onClose()
        setToDisconnect(null)
        toast.success({ title: t('manage.disconnectSuccess') })
      },
      onError: (error) => toast.error({ title: errorMessage(error, t('manage.disconnectError')) }),
    })

  return (
    <>
      <Drawer
        open={isOpen}
        onClose={onClose}
        placement="right"
        width="normal"
        title={t('manage.title')}
      >
        <div className="flex h-full flex-col">
          <div className="border-b border-border-subtle bg-bg-surface-subtle p-4">
            <div className="flex items-start gap-3">
              <InstagramLogo aria-hidden className="shrink-0 text-icon-lg" />
              <div className="min-w-0">
                <p className="text-label-md text-text-primary">
                  {t('connection.connectedCount', { count: integration.accounts.length })}
                </p>
                <p className="mt-1 text-body-sm text-text-tertiary">{t('manage.description')}</p>
                <PlanUsageLine item="channels" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {canManage ? (
                <Button size="sm" icon={<IconPlus />} loading={isLoggingIn} onClick={onAddAccount}>
                  {t('manage.addAccount')}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                icon={<IconRefresh />}
                loading={refresh.isPending && refresh.variables === undefined}
                onClick={() => syncNow()}
              >
                {t('sync.refresh')}
              </Button>
            </div>
          </div>
          <div className="app-scrollbar flex-1 overflow-y-auto p-4">
            <div className="grid gap-3">
              {integration.accounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  canManage={canManage}
                  reconnecting={
                    isLoggingIn || (reconnect.isPending && reconnect.variables === account.id)
                  }
                  syncing={refresh.isPending && refresh.variables === account.id}
                  onReconnect={() => reconnectAccount(account)}
                  onSync={() => syncNow(account.id)}
                  onDisconnect={() => setToDisconnect(account)}
                />
              ))}
            </div>
          </div>
          {canManage && integration.accounts.length > 1 ? (
            <div className="border-t border-border-subtle bg-bg-surface p-4">
              <Button
                className="w-full"
                variant="destructive"
                icon={<IconDisconnect />}
                onClick={() => setToDisconnect('all')}
              >
                {t('manage.disconnectAll')}
              </Button>
            </div>
          ) : null}
        </div>
      </Drawer>
      <Modal
        open={toDisconnect !== null}
        title={
          toDisconnect === 'all'
            ? t('manage.disconnectAllTitle')
            : t('manage.disconnectTitle', {
                name: toDisconnect ? `@${toDisconnect.username}` : '',
              })
        }
        onClose={() => setToDisconnect(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setToDisconnect(null)}>{t('common.cancel')}</Button>
            <Button variant="destructive" loading={disconnect.isPending} onClick={disconnectChosen}>
              {t('manage.disconnect')}
            </Button>
          </div>
        }
      >
        <p className="text-body-sm text-text-tertiary">{t('manage.disconnectDescription')}</p>
      </Modal>
    </>
  )
}

function AccountCard({
  account,
  canManage,
  reconnecting,
  syncing,
  onReconnect,
  onSync,
  onDisconnect,
}: {
  account: InstagramAccountDto
  canManage: boolean
  reconnecting: boolean
  syncing: boolean
  onReconnect: () => void
  onSync: () => void
  onDisconnect: () => void
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const count = (value?: number) => orDash(value, (known) => formatCompact(known, locale))
  const working = account.health === 'connected' || account.health === 'token_expiring'
  const facts = [
    {
      key: 'lastSynced',
      value: account.sync.lastSyncedAt
        ? formatDateTime(account.sync.lastSyncedAt, locale)
        : t('common.never'),
    },
    { key: 'connected', value: formatDate(account.connectedAt, locale) },
  ] as const

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-xs">
      <div className="flex items-start gap-3">
        <Avatar name={account.name} src={account.avatarUrl} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="truncate text-label-md text-text-primary">{account.name}</strong>
            <StatusTag tone={HEALTH_TONE[account.health]}>
              {account.health === 'token_expiring' && account.reconnectBy
                ? t('health.token_expiring', { date: formatDate(account.reconnectBy, locale) })
                : t(
                    `health.${account.health === 'token_expiring' ? 'reconnect_required' : account.health}`,
                  )}
            </StatusTag>
            <PlanLockedTag channelId={account.id} />
          </div>
          <p className="mt-1 text-caption text-text-tertiary">@{account.username}</p>
          {account.issue ? (
            <p className="mt-2 text-caption text-error-700">
              {t(`health.issues.${account.issue}`)}
            </p>
          ) : null}
          {working && !account.canPublish ? (
            <p className="mt-2 text-caption text-warning-700">{t('health.noPublish')}</p>
          ) : null}
          {working && !account.canReadInsights ? (
            <p className="mt-2 text-caption text-warning-700">{t('health.noInsights')}</p>
          ) : null}
          {working && !account.canComment ? (
            <p className="mt-2 text-caption text-warning-700">{t('health.noComment')}</p>
          ) : null}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        {(
          [
            { key: 'followers', value: count(account.followersCount) },
            { key: 'media', value: count(account.mediaCount) },
          ] as const
        ).map((stat) => (
          <div key={stat.key} className="grid gap-[2px] rounded-lg bg-bg-surface-subtle px-3 py-2">
            <dt className="text-caption text-text-tertiary">{t(`manage.${stat.key}`)}</dt>
            <dd className="text-label-md tabular-nums text-text-primary">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-3 grid gap-1 text-caption">
        {facts.map((fact) => (
          <div key={fact.key} className="flex justify-between gap-3">
            <dt className="shrink-0 text-text-tertiary">{t(`manage.${fact.key}`)}</dt>
            <dd className="truncate text-text-secondary">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
        {canManage &&
        (account.health !== 'connected' ||
          !account.canPublish ||
          !account.canReadInsights ||
          !account.canComment) ? (
          <Button size="sm" icon={<IconRefresh />} loading={reconnecting} onClick={onReconnect}>
            {t(needsProfessional(account) ? 'health.check' : 'health.reconnect')}
          </Button>
        ) : null}
        {working ? (
          <Button
            size="sm"
            variant="ghost"
            icon={<IconRefresh />}
            loading={syncing}
            onClick={onSync}
          >
            {t('manage.syncNow')}
          </Button>
        ) : null}
        <a
          href={`https://www.instagram.com/${encodeURIComponent(account.username)}/`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-label-sm text-text-secondary hover:bg-bg-surface-muted hover:text-text-primary focus-visible:focus-ring"
        >
          <IconOpen aria-hidden />
          {t('manage.openProfile')}
        </a>
        {canManage ? (
          <Button size="sm" variant="ghost" icon={<IconDisconnect />} onClick={onDisconnect}>
            {t('manage.disconnect')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
