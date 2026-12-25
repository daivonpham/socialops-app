import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PlanLimitModal, usePlanFull } from '@/features/plans'
import { CodedError, parseErrorCode } from '@/shared/api/errors'
import { useApiErrorMessage, useUrlFilters } from '@/shared/hooks'
import { hasPermission, PERMISSIONS, usePermissions } from '@/shared/permissions'
import { useActiveBrand } from '@/shared/scope'
import {
  AccountSwitcher,
  AnalyticsFilters,
  Badge,
  Button,
  EmptyState,
  InstagramLogo,
  IconSettings,
  SectionError,
  Spin,
  Tabs,
  useToast,
} from '@/shared/ui'
import {
  INSTAGRAM_QUERY_KEYS,
  useConnectInstagram,
  useInstagramIntegration,
  useRefreshInstagramConnection,
  type InstagramQuery,
  type InstagramRange,
} from '../api'
import { InstagramAccountSelectModal } from '../components/InstagramAccountSelectModal'
import { InstagramConnectionHealthBanner } from '../components/InstagramConnectionHealthBanner'
import { InstagramDisconnected } from '../components/InstagramDisconnected'
import { InstagramPostsTab } from '../components/InstagramPostsTab'
import { InstagramSyncBanner, useRefreshOnInstagramSync } from '../components/InstagramSyncStatus'
import { ManageInstagramAccountsDrawer } from '../components/ManageInstagramAccountsDrawer'
import { InstagramDashboard } from '../components/dashboard/InstagramDashboard'

const DEFAULT_FILTERS = {
  tab: 'overview',
  accountId: 'all',
  range: '30d',
  since: '',
  until: '',
  compare: 'previous',
  /** A login that finished outside a popup: its accounts are chosen here. */
  connectionId: '',
}

const RANGES: readonly string[] = ['7d', '28d', '30d', '60d', '90d']

/** What the login popup sends back. */
type LoginResult = {
  type?: string
  brandId?: string | null
  connectionId?: string | null
  autoConnected?: boolean
  restoredAccounts?: number
  error?: string | null
}

export default function InstagramPage() {
  const { t } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const toast = useToast()
  const queryClient = useQueryClient()
  const { brandId } = useActiveBrand()
  const integration = useInstagramIntegration(brandId)
  const connect = useConnectInstagram()
  const refreshConnection = useRefreshInstagramConnection(brandId)
  const channelsFull = usePlanFull('channels')
  const { granted } = usePermissions()
  const [filters, setFilters] = useUrlFilters(DEFAULT_FILTERS)
  const [planLimitOpen, setPlanLimitOpen] = useState(false)
  const [isManagerOpen, setIsManagerOpen] = useState(false)
  const canManage = hasPermission(granted, PERMISSIONS.CHANNELS_MANAGE.key)
  useRefreshOnInstagramSync(brandId ?? '', integration.data?.accounts ?? [])

  useEffect(() => {
    const receiveResult = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const result = event.data as LoginResult
      if (result?.type !== 'socialops.instagram.oauth') return
      if (result.error === 'INSTAGRAM_OAUTH_CANCELLED') {
        toast.info({ title: t('oauth.cancelled') })
        return
      }
      if (result.error || !result.brandId || !result.connectionId) {
        toast.error({
          title: errorMessage(
            new CodedError(parseErrorCode(result.error, 'INSTAGRAM_OAUTH_FAILED')),
            t('oauth.failed'),
          ),
        })
        return
      }
      if (result.brandId !== brandId) return
      void refreshConnection()
      if (result.autoConnected) {
        toast.success({ title: t('oauth.connected') })
        return
      }
      if (result.restoredAccounts)
        toast.success({ title: t('oauth.restored', { count: result.restoredAccounts }) })
      queryClient.removeQueries({
        queryKey: INSTAGRAM_QUERY_KEYS.options(result.brandId, result.connectionId),
        exact: true,
      })
      setFilters({ connectionId: result.connectionId })
    }
    window.addEventListener('message', receiveResult)
    return () => window.removeEventListener('message', receiveResult)
  }, [brandId, errorMessage, queryClient, refreshConnection, setFilters, t, toast])

  const login = () =>
    connect.mutate(brandId!, {
      onError: (error) => toast.error({ title: errorMessage(error, t('oauth.startError')) }),
    })
  // Adding needs room in the plan; reconnecting what is already here does not.
  const addAccount = () => (channelsFull ? setPlanLimitOpen(true) : login())

  if (!brandId)
    return (
      <div className="py-16">
        <EmptyState title={t('noBrand.title')} description={t('noBrand.description')} />
      </div>
    )
  if (integration.isPending)
    return (
      <div role="status" aria-label={t('common.loading')} className="flex justify-center py-16">
        <Spin size="lg" />
      </div>
    )
  if (integration.isError)
    return (
      <SectionError
        title={t('common.loadError')}
        retryLabel={t('common.retry')}
        onRetry={() => void integration.refetch()}
      />
    )

  const data = integration.data
  const accounts = data.accounts
  if (!data.available && !accounts.length)
    return (
      <div className="py-16">
        <EmptyState title={t('unavailable.title')} description={t('unavailable.description')} />
      </div>
    )

  const modals = (
    <>
      <PlanLimitModal
        need="channels"
        open={planLimitOpen}
        onClose={() => setPlanLimitOpen(false)}
      />
      <InstagramAccountSelectModal
        brandId={brandId}
        connectionId={filters.connectionId || null}
        loggingIn={connect.isPending}
        onLoginAgain={login}
        onClose={() => setFilters({ connectionId: '' })}
      />
    </>
  )

  if (data.state === 'disconnected')
    return (
      <>
        <InstagramDisconnected
          canConnect={canManage}
          isConnecting={connect.isPending}
          onConnect={addAccount}
        />
        {modals}
      </>
    )

  const unhealthy = accounts.filter((account) => account.health !== 'connected')
  const tab = filters.tab === 'posts' ? 'posts' : 'overview'
  const accountId = accounts.some((account) => account.id === filters.accountId)
    ? filters.accountId
    : 'all'
  const query: InstagramQuery = {
    accountId,
    range: (RANGES.includes(filters.range) ? filters.range : '30d') as InstagramRange,
    since: filters.since || undefined,
    until: filters.until || undefined,
    compare: filters.compare,
  }
  const shown = accountId === 'all' ? accounts : accounts.filter((a) => a.id === accountId)

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <InstagramLogo aria-hidden className="h-12 w-12 shrink-0" />
          <div>
            <h1 className="text-heading-2 font-semibold text-text-primary">{t('title')}</h1>
            <p className="mt-1 text-body-sm text-text-secondary">
              {t('connection.connectedCount', { count: accounts.length })}
              {unhealthy.length
                ? ` · ${t('connection.needsReconnect', { count: unhealthy.length })}`
                : ''}{' '}
              · {t('subtitle')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AccountSwitcher
            accounts={accounts}
            selectedId={accountId}
            allLabel={t('common.allAccounts')}
            platformIcon={<InstagramLogo aria-hidden />}
            searchPlaceholder={t('connection.searchAccounts')}
            ariaLabel={t('connection.accountSwitcherLabel')}
            addLabel={canManage ? t('connection.addAccount') : undefined}
            onChange={(next) => setFilters({ accountId: next })}
            onAdd={addAccount}
          />
          <span className="relative inline-flex">
            <Button
              icon={<IconSettings />}
              aria-label={
                unhealthy.length
                  ? t('connection.manageWithIssues', { count: unhealthy.length })
                  : t('connection.manage')
              }
              title={t('connection.manage')}
              onClick={() => setIsManagerOpen(true)}
            />
            {unhealthy.length ? (
              <Badge count={unhealthy.length} tone="danger" placement="corner" aria-hidden />
            ) : null}
          </span>
        </div>
      </header>

      <InstagramConnectionHealthBanner
        accounts={accounts}
        canManage={canManage}
        reconnecting={connect.isPending}
        onReconnect={login}
        onManage={() => setIsManagerOpen(true)}
      />
      <InstagramSyncBanner accounts={shown} />

      {/* The view tabs get a row of their own until the filters fit beside them (1280px). */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
        <Tabs
          value={tab}
          ariaLabel={t('tabs.label')}
          onChange={(value) => setFilters({ tab: value })}
          options={[
            { value: 'overview', label: t('tabs.overview') },
            { value: 'posts', label: t('tabs.posts') },
          ]}
        />
        <div className="flex min-w-0 xl:justify-end">
          <AnalyticsFilters
            range={query.range}
            since={query.since}
            until={query.until}
            compare={query.compare}
            onChange={setFilters}
          />
        </div>
      </div>
      {tab === 'overview' ? (
        <InstagramDashboard
          brandId={brandId}
          query={query}
          accounts={accounts}
          onSelectAccount={(next) => setFilters({ accountId: next })}
        />
      ) : (
        <InstagramPostsTab brandId={brandId} query={query} />
      )}
      <ManageInstagramAccountsDrawer
        brandId={brandId}
        integration={data}
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
        onAddAccount={addAccount}
        onLogin={login}
        isLoggingIn={connect.isPending}
        canManage={canManage}
      />
      {modals}
    </div>
  )
}
