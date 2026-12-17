import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { ParseKeys } from 'i18next'
import { useTranslation } from 'react-i18next'
import { completeAppTour } from '@/features/profile/api'
import { useWorkspaces } from '@/features/workspaces'
import { useAuth } from '@/shared/auth'
import { usePermissions } from '@/shared/permissions'
import { motion } from '@/shared/styles/tokens'
import {
  IconAllPlatforms,
  IconArrowLeftSmall,
  IconBarChart,
  IconBrandManagement,
  IconCalendar,
  IconCheckCircle,
  IconClock,
  IconHelp,
  IconLayers,
  IconLink,
  IconMembers,
  IconMenu,
  IconNotification,
  IconProfile,
  IconReports,
  IconSidebarCollapse,
  IconSliders,
  IconSparkles,
  IconWorkspaces,
  Tour,
  type TourPlacement,
  type TourStep,
} from '@/shared/ui'

/** Where each step points: the shell marks those elements with `data-tour="<name>"`. */
type TourTarget =
  | 'menu'
  | 'workspace'
  | 'brand'
  | 'pages'
  | 'notifications'
  | 'account'
  | 'area'
  | 'summary'
  | 'platforms'
  | 'manage'
  | 'collapse'

type TourStepKey = 'welcome' | TourTarget | 'done'

type TourStepDef = {
  key: TourStepKey
  icon: ReactNode
  target?: TourTarget
  placement?: TourPlacement
  /** Short lines under the sentence. */
  points?: { key: ParseKeys<'app'>; icon: ReactNode }[]
}

const STEPS: TourStepDef[] = [
  {
    key: 'welcome',
    icon: <IconSparkles />,
    points: [
      { key: 'tour.welcome.points.time', icon: <IconClock /> },
      { key: 'tour.welcome.points.replay', icon: <IconHelp /> },
    ],
  },
  { key: 'menu', icon: <IconMenu />, target: 'menu', placement: 'bottomLeft' },
  {
    key: 'workspace',
    icon: <IconWorkspaces />,
    target: 'workspace',
    placement: 'bottomLeft',
  },
  {
    key: 'brand',
    icon: <IconBrandManagement />,
    target: 'brand',
    placement: 'bottomLeft',
  },
  {
    key: 'pages',
    icon: <IconLayers />,
    target: 'pages',
    placement: 'bottom',
    points: [
      { key: 'tour.pages.points.overview', icon: <IconBarChart /> },
      { key: 'tour.pages.points.plan', icon: <IconCalendar /> },
    ],
  },
  {
    key: 'notifications',
    icon: <IconNotification />,
    target: 'notifications',
    placement: 'bottomRight',
  },
  { key: 'account', icon: <IconProfile />, target: 'account', placement: 'bottomRight' },
  { key: 'area', icon: <IconArrowLeftSmall />, target: 'area', placement: 'right' },
  {
    key: 'summary',
    icon: <IconAllPlatforms />,
    target: 'summary',
    placement: 'right',
  },
  {
    key: 'platforms',
    icon: <IconLink />,
    target: 'platforms',
    placement: 'right',
  },
  {
    key: 'manage',
    icon: <IconSliders />,
    target: 'manage',
    placement: 'right',
    points: [
      { key: 'tour.manage.points.reports', icon: <IconReports /> },
      { key: 'tour.manage.points.members', icon: <IconMembers /> },
    ],
  },
  { key: 'collapse', icon: <IconSidebarCollapse />, target: 'collapse', placement: 'right' },
  {
    key: 'done',
    icon: <IconCheckCircle />,
    points: [
      { key: 'tour.done.points.platform', icon: <IconAllPlatforms /> },
      { key: 'tour.done.points.connect', icon: <IconLink /> },
      { key: 'tour.done.points.plan', icon: <IconCalendar /> },
    ],
  },
]

/** The first marked element that is on screen: the bar and the sidebar differ by screen width. */
function findTarget(name: TourTarget): HTMLElement | null {
  const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)
  for (const element of elements) {
    const rect = element.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return element
  }
  return null
}

/**
 * Opens by itself once for a new account, after the Brand step of onboarding is done and the
 * sidebar has its items, and again whenever the user asks for it from the account menu.
 */
export function useAppTour() {
  const { user, updateUser } = useAuth()
  const { isLoading: permissionsLoading } = usePermissions()
  const workspaces = useWorkspaces()
  const [replaying, setReplaying] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const completionSent = useRef(false)
  const complete = useMutation({ mutationFn: completeAppTour, onSuccess: updateUser })

  const firstVisit = user?.appTourCompleted === false && user.brandOnboardingCompleted && !dismissed
  const ready = !permissionsLoading && !workspaces.isPending

  return {
    open: replaying || (firstVisit && ready),
    start: () => setReplaying(true),
    close: () => {
      setReplaying(false)
      setDismissed(true)
      // Skipped or finished alike; if saving fails it shows again on the next visit.
      if (user?.appTourCompleted === false && !completionSent.current) {
        completionSent.current = true
        complete.mutate(undefined, {
          onError: () => {
            completionSent.current = false
          },
        })
      }
    },
  }
}

export function AppTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('app')
  const [current, setCurrent] = useState(0)
  const [visibleSteps, setVisibleSteps] = useState<TourStepDef[] | null>(null)

  useEffect(() => {
    if (!open) {
      setVisibleSteps(null)
      return
    }
    // Let the sidebar finish opening before measuring what is on screen.
    const timer = window.setTimeout(() => {
      setCurrent(0)
      setVisibleSteps(STEPS.filter((step) => !step.target || findTarget(step.target)))
    }, motion.duration.drawer)
    return () => window.clearTimeout(timer)
  }, [open])

  const steps = useMemo<TourStep[]>(
    () =>
      (visibleSteps ?? []).map(({ key, icon, target, placement, points }) => ({
        target: target ? () => findTarget(target) : undefined,
        placement,
        icon,
        title: t(`tour.${key}.title`),
        description: (
          <>
            <p>{t(`tour.${key}.description`)}</p>
            {points ? (
              <ul className="mt-3 flex flex-col gap-2 rounded-lg bg-bg-surface-subtle p-3 text-start">
                {points.map((point) => (
                  <li key={point.key} className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-bg-elevated text-icon-sm text-brand-700"
                    >
                      {point.icon}
                    </span>
                    <span className="text-text-primary">{t(point.key)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ),
      })),
    [visibleSteps, t],
  )

  if (!open || steps.length === 0) return null

  return (
    <Tour
      open
      steps={steps}
      current={current}
      onChange={setCurrent}
      onClose={onClose}
      onFinish={onClose}
      skipLabel={t('tour.skip')}
      stepLabel={(index, total) => t('tour.stepLabel', { current: index, total })}
      finishLabel={t('tour.finish')}
    />
  )
}
