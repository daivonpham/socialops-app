import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Drawer } from '@/shared/ui'
import { AccountSidebar } from './AccountSidebar'
import { TopBar } from './TopBar'

/**
 * The account area: the person, their Workspaces and what they pay for. It sits outside any
 * Workspace, so it has no Workspace or Brand switcher and its own sidebar.
 */
export default function AccountLayout() {
  const { pathname } = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  useEffect(() => {
    setMobileNavOpen(false)
  }, [pathname])

  return (
    <div className="flex h-screen flex-col bg-bg-surface text-text-primary">
      <TopBar area="account" onOpenSidebar={() => setMobileNavOpen(true)} />
      <div className="flex min-h-0 flex-1">
        <div className="hidden min-h-0 w-sidebar shrink-0 border-e border-border-subtle lg:flex lg:flex-col">
          <AccountSidebar />
        </div>
        <main
          data-popup-root
          className="app-scrollbar relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-5 xl:p-6"
        >
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
      <Drawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)}>
        <AccountSidebar />
      </Drawer>
    </div>
  )
}
