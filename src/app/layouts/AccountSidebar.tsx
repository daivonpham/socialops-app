import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/app/router/paths'
import { getNavEntries } from '@/app/router/routes'
import { useWorkspaces } from '@/features/workspaces'
import { useActiveWorkspace } from '@/shared/scope'
import { Divider, IconArrowLeftSmall, NavItem, SectionLabel } from '@/shared/ui'

const GROUPS = [
  { key: 'account', entries: getNavEntries('account') },
  { key: 'billing', entries: getNavEntries('billing') },
] as const

/** The way back to the open Workspace, then the account screens, derived from the route tree. */
export function AccountSidebar({
  inDrawer = false,
  collapsed = false,
  onPreviewOpen,
  onPreviewClose,
}: {
  inDrawer?: boolean
  collapsed?: boolean
  onPreviewOpen?: () => void
  onPreviewClose?: () => void
}) {
  const { t } = useTranslation('app')
  const { workspaceId } = useActiveWorkspace()
  const workspace = useWorkspaces().data?.find((item) => item.id === workspaceId)

  return (
    <nav
      aria-label={t('sections.account')}
      className={
        'app-scrollbar flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto bg-bg-surface p-2 transition-[width] duration-drawer ease-standard [&>*]:shrink-0 ' +
        (inDrawer
          ? 'w-full'
          : (collapsed ? 'w-sidebar-collapsed' : 'w-sidebar') + ' border-e border-border-subtle')
      }
      onMouseEnter={onPreviewOpen}
      onMouseLeave={onPreviewClose}
    >
      <NavItem
        to={ROUTES.ROOT}
        end
        icon={<IconArrowLeftSmall />}
        label={workspace?.name ?? t('account.back')}
        collapsed={collapsed}
      />
      <Divider className="my-1" />
      {GROUPS.map(({ key, entries }) => (
        <div key={key} className="flex flex-col gap-1 pb-2">
          {collapsed ? null : (
            <SectionLabel className="px-3 pb-1 pt-2">{t(`sections.${key}`)}</SectionLabel>
          )}
          {entries.map((entry) => (
            <NavItem
              key={entry.path}
              to={entry.path}
              icon={entry.icon}
              label={t(entry.labelKey)}
              collapsed={collapsed}
              tone="primary"
            />
          ))}
        </div>
      ))}
    </nav>
  )
}
