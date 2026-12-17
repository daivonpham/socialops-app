import { generatePath, useMatch } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/app/router/paths'
import { BrandSwitcher } from '@/features/brands'
import { getNavEntries, type NavEntry } from '@/app/router/routes'
import { PlatformNavList } from '@/features/social-accounts'
import { useWorkspaces, WorkspaceSwitcher } from '@/features/workspaces'
import { allOf, usePermissions } from '@/shared/permissions'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Divider, IconArrowLeftSmall, NavItem, SectionLabel, Spin } from '@/shared/ui'
import { hasWorkspaceRouteAccess } from '@/app/router/workspace-access'

const summaryNav = getNavEntries('summary')
const mainNav = getNavEntries('main')

/**
 * Chrome only — zero API calls. Static entries are derived from the route
 * tree (handle.nav / handle.requires); the platform section is Brand-scoped
 * DATA rendered by the social-accounts feature component.
 */
export function Sidebar({
  inDrawer = false,
  showScopeControls = false,
  collapsed = false,
  onPreviewOpen,
  onPreviewClose,
}: {
  inDrawer?: boolean
  showScopeControls?: boolean
  collapsed?: boolean
  onPreviewOpen?: () => void
  onPreviewClose?: () => void
}) {
  const { t } = useTranslation('app')
  const { granted, isLoading } = usePermissions()
  const { brandId } = useActiveBrand()
  const { workspaceId } = useActiveWorkspace()
  const workspaces = useWorkspaces()
  const role = workspaces.data?.find((workspace) => workspace.id === workspaceId)?.role
  const isPlanning = Boolean(useMatch({ path: ROUTES.PLATFORM_PLANNING, end: false }))
  const platformPath = isPlanning ? ROUTES.PLATFORM_PLANNING : ROUTES.PLATFORM_OVERVIEW
  const canSee = (entry: NavEntry) => {
    if (entry.path === ROUTES.MEMBERS)
      return (entry.requires ?? []).every((permission) => hasWorkspaceRouteAccess(role, permission))
    return brandId === null || !entry.requires || allOf(granted, entry.requires)
  }

  return (
    <aside
      className={
        'app-scrollbar flex min-h-0 flex-1 shrink-0 flex-col gap-1 overflow-x-hidden overflow-y-auto bg-bg-surface transition-[width,padding] duration-drawer ease-standard [&>*]:shrink-0 ' +
        (inDrawer
          ? 'w-full p-2'
          : collapsed
            ? 'w-sidebar-collapsed border-e border-border-subtle p-2'
            : 'w-sidebar border-e border-border-subtle p-2')
      }
      onMouseEnter={onPreviewOpen}
      onMouseLeave={onPreviewClose}
    >
      <div data-tour={inDrawer ? undefined : 'area'}>
        <NavItem
          to={ROUTES.ACCOUNT}
          icon={<IconArrowLeftSmall />}
          label={t('sections.account')}
          collapsed={collapsed}
        />
      </div>
      <Divider className="my-1" />

      {showScopeControls ? (
        <>
          <div className="grid gap-2 pb-2">
            <WorkspaceSwitcher />
            <BrandSwitcher />
          </div>
          <Divider className="my-2" />
        </>
      ) : null}

      <div data-tour={inDrawer ? undefined : 'summary'} className="flex flex-col gap-1">
        {collapsed ? null : (
          <SectionLabel className="px-3 pb-1 pt-2">{t('sections.summary')}</SectionLabel>
        )}
        {summaryNav.filter(canSee).map((entry) => renderEntry(entry, collapsed, t(entry.labelKey)))}
      </div>

      <Divider className={collapsed ? 'my-1' : 'my-2'} />

      <div data-tour={inDrawer ? undefined : 'platforms'} className="flex flex-col gap-1">
        {collapsed ? null : (
          <SectionLabel className="px-3 pb-1 pt-2">{t('sections.platforms')}</SectionLabel>
        )}
        <PlatformNavList
          collapsed={collapsed}
          getHref={(platform) => generatePath(platformPath, { platform })}
        />
      </div>

      <Divider className={collapsed ? 'my-1' : 'my-2'} />

      {isLoading || workspaces.isPending ? (
        <div className="px-3 py-2">
          <Spin size="sm" />
        </div>
      ) : (
        <div data-tour={inDrawer ? undefined : 'manage'} className="flex flex-col gap-1">
          {mainNav.filter(canSee).map((entry) => renderEntry(entry, collapsed, t(entry.labelKey)))}
        </div>
      )}
    </aside>
  )
}

function renderEntry(entry: NavEntry, collapsed: boolean, label: string) {
  return (
    <NavItem
      key={entry.path}
      to={entry.path}
      icon={entry.icon}
      label={label}
      collapsed={collapsed}
      tone="primary"
    />
  )
}
