import { useTranslation } from 'react-i18next'
import { IconInstagram, InstagramLogo, PlatformDisconnected } from '@/shared/ui'

/** The Instagram screen before any account is connected; same layout as the other platforms. */
export function InstagramDisconnected({
  canConnect,
  isConnecting,
  onConnect,
}: {
  canConnect: boolean
  isConnecting: boolean
  onConnect: () => void
}) {
  const { t } = useTranslation('instagram')

  return (
    <PlatformDisconnected
      tone="instagram"
      icon={<InstagramLogo aria-hidden className="h-10 w-10 shrink-0" />}
      buttonIcon={<IconInstagram />}
      canConnect={canConnect}
      isConnecting={isConnecting}
      onConnect={onConnect}
      text={{
        title: t('title'),
        heroTitle: t('connection.disconnectedTitle'),
        heroDescription: t('connection.disconnectedDescription'),
        connect: t('connection.connect'),
        connecting: t('connection.connecting'),
        permissionReason: t('connection.permissionReason'),
        featuresLabel: t('connection.featuresLabel'),
        insightsTitle: t('connection.insightsTitle'),
        insightsDescription: t('connection.insightsDescription'),
        performanceTitle: t('connection.performanceTitle'),
        performanceDescription: t('connection.performanceDescription'),
        planningTitle: t('connection.planningTitle'),
        planningDescription: t('connection.planningDescription'),
        followers: t('metrics.followers'),
        views: t('metrics.views'),
        interactions: t('metrics.interactions'),
        posts: t('metrics.posts'),
        scheduled: t('connection.scheduled'),
        draft: t('connection.draft'),
        requirements: {
          title: t('connection.requirementsTitle'),
          items: [
            t('connection.requirementProfessional'),
            t('connection.requirementLogin'),
            t('connection.requirementNoPage'),
          ],
        },
      }}
    />
  )
}
