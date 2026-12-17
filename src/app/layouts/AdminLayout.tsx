import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/app/router/paths'
import { RouteAccessGuard } from '@/app/router/guards'
import { AiAssistantLauncher, AiAssistantProvider } from '@/features/ai-content'
import { BrandOnboardingModal } from '@/features/brands/components/BrandOnboardingModal'
import {
  getPlanningCreatePath,
  getPlanningEditPath,
  PLANNING_QUERY_KEYS,
} from '@/features/planning'
import { PlanNotice } from '@/features/plans'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Drawer } from '@/shared/ui'
import { AppTour, useAppTour } from './AppTour'
import { Sidebar } from './Sidebar'
import { SidebarToggle } from './SidebarToggle'
import { TopBar } from './TopBar'
import { useDesktopSidebar } from './useDesktopSidebar'

/** Shell chrome: top bar + left sidebar + content. No data fetching here. */
export default function AdminLayout() {
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const {
    open: sidebarOpen,
    expanded: sidebarExpanded,
    setOpen: setSidebarOpen,
    toggle: toggleSidebar,
    onPreviewOpen,
    onPreviewClose,
  } = useDesktopSidebar()
  const { workspaceId } = useActiveWorkspace()
  const tour = useAppTour()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { brandId } = useActiveBrand()
  // The AI chat starts on the network of the screen; screens of every network start on Facebook.
  const platform =
    matchPath(`${ROUTES.PLATFORM}/*`, location.pathname)?.params.platform === 'tiktok'
      ? 'tiktok'
      : 'facebook'
  // The post screen has its own AI tools and its own buttons in that corner.
  const onPostScreen = Boolean(
    matchPath(ROUTES.PLATFORM_PLANNING_CREATE, location.pathname) ||
    matchPath(ROUTES.PLATFORM_PLANNING_EDIT, location.pathname),
  )

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  // The tour points at the sidebar's items, so it needs them shown with their names.
  useEffect(() => {
    if (!tour.open) return
    setSidebarOpen(true)
    setMobileNavOpen(false)
  }, [tour.open, setSidebarOpen])

  return (
    <AiAssistantProvider
      brandId={brandId}
      platform={platform}
      onOpenContent={(contentId, contentPlatform) =>
        navigate(getPlanningEditPath(contentPlatform, contentId))
      }
      onUseSuggestion={(aiSuggestion) =>
        navigate(getPlanningCreatePath(aiSuggestion.platform), { state: { aiSuggestion } })
      }
      onCreated={() => {
        if (brandId)
          void queryClient.invalidateQueries({ queryKey: PLANNING_QUERY_KEYS.root(brandId) })
      }}
    >
      <div className="flex h-screen flex-col bg-bg-surface text-text-primary">
        <BrandOnboardingModal workspaceId={workspaceId} />
        <AppTour open={tour.open} onClose={tour.close} />
        <TopBar
          onOpenSidebar={() => setMobileNavOpen(true)}
          desktopSidebarExpanded={sidebarExpanded}
          onPreviewOpen={onPreviewOpen}
          onPreviewClose={onPreviewClose}
          onStartTour={tour.start}
        />
        <div className="flex min-h-0 flex-1">
          {/* Kept beside the content from 1024px; narrower screens open it as a drawer (§55). */}
          <div className="hidden min-h-0 lg:flex lg:flex-col">
            <Sidebar
              collapsed={!sidebarExpanded}
              onPreviewOpen={onPreviewOpen}
              onPreviewClose={onPreviewClose}
            />
            <SidebarToggle open={sidebarOpen} expanded={sidebarExpanded} onToggle={toggleSidebar} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <PlanNotice />
            <main
              data-popup-root
              className="app-scrollbar relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-5 xl:p-6"
            >
              <RouteAccessGuard>
                <Outlet />
              </RouteAccessGuard>
            </main>
          </div>
        </div>

        <Drawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)}>
          <Sidebar inDrawer showScopeControls />
        </Drawer>
        <AiAssistantLauncher hidden={onPostScreen || tour.open} />
      </div>
    </AiAssistantProvider>
  )
}
