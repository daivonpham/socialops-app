import { useTranslation } from 'react-i18next'
import { Button, IconSidebarCollapse, IconSidebarExpand } from '@/shared/ui'

/** The foot of the desktop sidebar. Keep it outside the hover target, so it never fights the preview. */
export function SidebarToggle({
  open,
  expanded,
  onToggle,
}: {
  open: boolean
  expanded: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation('app')
  return (
    <div
      data-tour="collapse"
      className={
        'shrink-0 border-e border-border-subtle bg-bg-surface transition-[width,padding] duration-drawer ease-standard ' +
        (expanded ? 'w-sidebar px-3 pb-3' : 'w-sidebar-collapsed px-2 pb-2')
      }
    >
      <div className="mb-2 h-px bg-border-subtle" />
      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          aria-label={open ? t('sidebar.collapse') : t('sidebar.expand')}
          onClick={onToggle}
        >
          <span aria-hidden className="flex items-center text-icon-md text-text-secondary">
            {open ? <IconSidebarCollapse /> : <IconSidebarExpand />}
          </span>
        </Button>
      </div>
    </div>
  )
}
