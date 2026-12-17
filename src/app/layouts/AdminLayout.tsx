import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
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
import { motion } from '@/shared/styles/tokens'
import { Button, Drawer, IconSidebarCollapse, IconSidebarExpand } from '@/shared/ui'
import { AppTour, useAppTour } from './AppTour'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

/** Shell chrome: top bar + left sidebar + content. No data fetching here. */
export default function AdminLayout() {
  const { t } = useTranslation('app')
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [desktopSidebarHover, setDesktopSidebarHover] = useState(false)
  const { workspaceId } = useActiveWorkspace()
  const desktopSidebarExpanded = desktopSidebarOpen || desktopSidebarHover
  const hoverCloseTimer = useRef<number | null>(null)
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

  const openDesktopPreview = () => {
    if (hoverCloseTimer.current !== null) {
      window.clearTimeout(hoverCloseTimer.current)
      hoverCloseTimer.current = null
    }
    if (!desktopSidebarOpen) setDesktopSidebarHover(true)
  }

  const closeDesktopPreview = () => {
    if (hoverCloseTimer.current !== null) window.clearTimeout(hoverCloseTimer.current)
    // Brief delay so moving between the TopBar rail and Sidebar does not flicker shut.
    hoverCloseTimer.current = window.setTimeout(() => {
      setDesktopSidebarHover(false)
      hoverCloseTimer.current = null
    }, motion.duration.fast)
  }

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  // The tour points at the sidebar's items, so it needs them shown with their names.
  useEffect(() => {
    if (!tour.open) return
    setDesktopSidebarOpen(true)
    setMobileNavOpen(false)
  }, [tour.open])

  useEffect(() => {
    return () => {
      if (hoverCloseTimer.current !== null) window.clearTimeout(hoverCloseTimer.current)
    }
  }, [])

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
          desktopSidebarExpanded={desktopSidebarExpanded}
          onPreviewOpen={openDesktopPreview}
          onPreviewClose={closeDesktopPreview}
          onStartTour={tour.start}
        />
        <div className="flex min-h-0 flex-1">
          {/* Kept beside the content from 1024px; narrower screens open it as a drawer (§55). */}
          <div className="hidden min-h-0 lg:flex lg:flex-col">
            <Sidebar
              collapsed={!desktopSidebarExpanded}
              onPreviewOpen={openDesktopPreview}
              onPreviewClose={closeDesktopPreview}
            />
            {/* Outside the sidebar hover target so the control never fights preview open/close. */}
            <div
              data-tour="collapse"
              className={
                'shrink-0 border-e border-border-subtle bg-bg-surface transition-[width,padding] duration-drawer ease-standard ' +
                (desktopSidebarExpanded ? 'w-sidebar px-3 pb-3' : 'w-sidebar-collapsed px-2 pb-2')
              }
            >
              <div className="mb-2 h-px bg-border-subtle" />
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={desktopSidebarOpen ? t('sidebar.collapse') : t('sidebar.expand')}
                  onClick={() => {
                    if (hoverCloseTimer.current !== null) {
                      window.clearTimeout(hoverCloseTimer.current)
                      hoverCloseTimer.current = null
                    }
                    setDesktopSidebarOpen((current) => !current)
                    setDesktopSidebarHover(false)
                  }}
                >
                  <span aria-hidden className="flex items-center text-icon-md text-text-secondary">
                    {desktopSidebarOpen ? <IconSidebarCollapse /> : <IconSidebarExpand />}
                  </span>
                </Button>
              </div>
            </div>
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
