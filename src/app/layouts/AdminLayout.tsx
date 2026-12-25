import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/app/router/paths'
import { RouteAccessGuard } from '@/app/router/guards'
import { AiAdvisorProvider, AssistantLauncher, useAiAdvisor } from '@/features/ai-advisor'
import { BrandOnboardingModal } from '@/features/brands/components/BrandOnboardingModal'
import {
  getPlanningCreatePath,
  getPlanningEditPath,
  PLANNING_QUERY_KEYS,
} from '@/features/planning'
import { PlanNotice } from '@/features/plans'
import { isPlatform } from '@/features/social-accounts'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Drawer } from '@/shared/ui'
import { AppTour, useAppTour } from './AppTour'
import { Sidebar } from './Sidebar'
import { SidebarToggle } from './SidebarToggle'
import { TopBar } from './TopBar'
import { useDesktopSidebar } from './useDesktopSidebar'

/** Makes way on the right for the advisor while it is docked there. */
function AdvisorDockSpace() {
  const width = useAiAdvisor()?.dockedWidth ?? 0
  return width ? <div aria-hidden className="shrink-0" style={{ width }} /> : null
}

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
  const routePlatform = matchPath(`${ROUTES.PLATFORM}/*`, location.pathname)?.params.platform
  const platform = isPlatform(routePlatform) ? routePlatform : 'facebook'
  // Below 1280px the post screen pins its publish bar to the bottom; the robot sits above it.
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
    <AiAdvisorProvider
      brandId={brandId}
      platform={platform}
      onAppLink={(path) => navigate(path)}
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
      <>
        {/* The docked advisor takes its room from the whole shell, top bar included. */}
        <div className="flex h-screen bg-bg-surface text-text-primary">
          <div className="flex min-w-0 flex-1 flex-col">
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
                <SidebarToggle
                  open={sidebarOpen}
                  expanded={sidebarExpanded}
                  onToggle={toggleSidebar}
                />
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
            <AssistantLauncher hidden={tour.open} raised={onPostScreen} />
          </div>
          <AdvisorDockSpace />
        </div>
      </>
    </AiAdvisorProvider>
  )
}
