import { generatePath, Link, useMatch, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/app/router/paths'
import { getNavEntries } from '@/app/router/routes'
import { BrandSwitcher } from '@/features/brands'
import { PLATFORMS } from '@/features/social-accounts'
import { NotificationsBell } from '@/features/notifications'
import { WorkspaceSwitcher } from '@/features/workspaces'
import {
  Avatar,
  Button,
  Dropdown,
  IconHelp,
  IconMenu,
  IconPlan,
  IconProfile,
  IconSignOut,
  Logo,
  NavItem,
  TopLoadingBar,
  useLocaleMenu,
} from '@/shared/ui'
import { useAuth } from '@/shared/auth'
import { useOpenNotification } from './useOpenNotification'

const topNav = getNavEntries('top')

/**
 * Chrome only — zero API calls. Data-driven parts (workspace/brand switchers, notification bell)
 * are feature components composed in. Height derives from compact tokens: 32px
 * controls + 8px vertical padding (design.md defines no explicit top bar height);
 * horizontal padding follows the page gutters of §6.1.
 */
export function TopBar({
  area = 'workspace',
  onOpenSidebar,
  desktopSidebarExpanded = true,
  onPreviewOpen,
  onPreviewClose,
  onStartTour,
}: {
  /** The account area is outside any Workspace: no switchers and no platform screens. */
  area?: 'workspace' | 'account'
  onOpenSidebar?: () => void
  desktopSidebarExpanded?: boolean
  onPreviewOpen?: () => void
  onPreviewClose?: () => void
  /** Opens the walk-through of the bar and sidebar again. */
  onStartTour?: () => void
}) {
  const { t } = useTranslation('app')
  const { user } = useAuth()
  const inWorkspace = area === 'workspace'
  const overviewMatch = useMatch(ROUTES.PLATFORM_OVERVIEW)
  const planningMatch = useMatch({ path: ROUTES.PLATFORM_PLANNING, end: false })
  const platformParam = overviewMatch?.params.platform ?? planningMatch?.params.platform
  const activePlatform = PLATFORMS.find((platform) => platform === platformParam)

  const platformNav = topNav.map((entry) =>
    activePlatform ? (
      <NavItem
        key={entry.path}
        to={generatePath(entry.path, { platform: activePlatform })}
        label={t(entry.labelKey)}
      />
    ) : (
      <span
        key={entry.path}
        aria-disabled="true"
        className="flex h-10 cursor-not-allowed items-center rounded-lg px-3 text-label-md text-text-disabled"
      >
        {t(entry.labelKey)}
      </span>
    ),
  )

  return (
    <>
      <header className="relative flex shrink-0 items-stretch border-b border-border-subtle bg-bg-surface">
        {/* Same width + right border as the sidebar so the rail reads as one column. */}
        <div
          className={
            'flex min-w-0 items-center gap-2 px-3 py-2 lg:shrink-0 lg:border-e lg:border-border-subtle lg:transition-[width] lg:duration-drawer lg:ease-standard ' +
            (desktopSidebarExpanded ? 'lg:w-sidebar' : 'lg:w-sidebar-collapsed lg:justify-center')
          }
          onMouseEnter={onPreviewOpen}
          onMouseLeave={onPreviewClose}
        >
          {onOpenSidebar ? (
            <span data-tour="menu" className="flex lg:hidden">
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('topbar.openNavigation')}
                onClick={onOpenSidebar}
              >
                <span className="flex items-center">
                  <IconMenu aria-hidden className="text-icon-md text-text-secondary" />
                </span>
              </Button>
            </span>
          ) : null}
          <Link
            to={ROUTES.ROOT}
            aria-label={t('topbar.home')}
            className="flex shrink-0 items-center gap-2 rounded-sm outline-none focus-visible:focus-ring"
          >
            <Logo size="sm" />
            {inWorkspace ? null : (
              <span
                className={
                  'text-label-lg font-semibold text-text-primary ' +
                  (desktopSidebarExpanded ? '' : 'lg:hidden')
                }
              >
                SocialOps
              </span>
            )}
          </Link>
          {inWorkspace ? (
            <div
              data-tour="workspace"
              className={desktopSidebarExpanded ? 'hidden min-w-0 flex-1 lg:block' : 'hidden'}
            >
              <WorkspaceSwitcher />
            </div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2 md:gap-3 md:px-5">
          {inWorkspace ? (
            <>
              <div data-tour="brand" className="hidden min-w-0 md:block">
                <BrandSwitcher />
              </div>
              <div className="flex-1" />
              <nav
                aria-label={t('topbar.primaryNavigation')}
                data-tour="pages"
                className="hidden items-center gap-1 lg:flex"
              >
                {platformNav}
              </nav>
            </>
          ) : (
            <p className="min-w-0 flex-1 truncate text-label-md text-text-primary">
              {user?.displayName ?? user?.email}
            </p>
          )}
          <span data-tour="notifications" className="flex">
            <NotificationBell />
          </span>
          <AccountMenu onStartTour={onStartTour} />
        </div>
        <TopLoadingBar label={t('topbar.loading')} />
      </header>
      {/* Below 1024px there is no room in the bar: a platform's Overview and Planning get their own
        row, so they can still be reached. */}
      {activePlatform ? (
        <nav
          aria-label={t('topbar.primaryNavigation')}
          data-tour="pages"
          className="flex shrink-0 items-center gap-1 border-b border-border-subtle bg-bg-surface px-4 py-1 md:px-5 lg:hidden"
        >
          {platformNav}
        </nav>
      ) : null}
    </>
  )
}

function NotificationBell() {
  const open = useOpenNotification()
  return <NotificationsBell onOpen={(value) => void open(value)} />
}

function AccountMenu({ onStartTour }: { onStartTour?: () => void }) {
  const { t } = useTranslation('app')
  const { locale, items: localeItems, selectLocale } = useLocaleMenu()
  const { signOut, user } = useAuth()
  const navigate = useNavigate()

  const selectItem = (key: string) => {
    if (key === 'profile') {
      navigate(ROUTES.PROFILE)
      return
    }
    if (key === 'plan') {
      navigate(ROUTES.PLAN)
      return
    }
    if (key === 'tour') {
      onStartTour?.()
      return
    }
    if (key === 'sign-out') {
      void signOut().finally(() => navigate(ROUTES.LOGIN, { replace: true }))
      return
    }
    selectLocale(key)
  }

  return (
    <Dropdown
      placement="bottomRight"
      selectedKey={locale}
      onSelect={selectItem}
      items={[
        { key: 'profile', label: t('account.profile'), icon: <IconProfile /> },
        { key: 'plan', label: t('account.plan'), icon: <IconPlan /> },
        ...(onStartTour ? [{ key: 'tour', label: t('tour.replay'), icon: <IconHelp /> }] : []),
        { type: 'divider' },
        ...localeItems,
        { type: 'divider' },
        { key: 'sign-out', label: t('account.signOut'), icon: <IconSignOut />, danger: true },
      ]}
    >
      {/* Google users render their profile image; other accounts fall back to initials. */}
      <button
        type="button"
        aria-label={t('account.menu')}
        data-tour="account"
        className="rounded-full outline-none focus-visible:focus-ring"
      >
        <Avatar
          name={user?.displayName ?? user?.email ?? 'User'}
          src={user?.avatarUrl ?? undefined}
          size="sm"
        />
      </button>
    </Dropdown>
  )
}
