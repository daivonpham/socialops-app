import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import assistantRobot from '@/assets/ai/assistant-robot.svg'
import { FACEBOOK_ROUTES } from '@/features/facebook'
import { INSTAGRAM_ROUTES } from '@/features/instagram'
import { availablePlatforms, useSocialAccountCounts } from '@/features/social-accounts'
import { TIKTOK_ROUTES } from '@/features/tiktok'
import { useActiveBrand } from '@/shared/scope'
import { Button, IconFacebook, IconInstagram, IconTikTok } from '@/shared/ui'
import type { AiAvailability } from '../api'

/**
 * The assistant has nowhere to post. Either nothing is connected, or the Pages are connected by a
 * Facebook user who may only see their insights. Someone who manages the Brand's channels is taken
 * straight to where they connect; anyone else is told whom to ask.
 */
export function AiNoAccounts({
  availability,
  onLeave,
}: {
  availability: AiAvailability
  /** Closes the assistant before going to connect. */
  onLeave: () => void
}) {
  const { t, i18n } = useTranslation('aiContent')
  const navigate = useNavigate()
  const { brandId } = useActiveBrand()
  const counts = useSocialAccountCounts(brandId)
  const instagramOpen = availablePlatforms(counts.data).includes('instagram')
  const blocked = availability.unpostablePages
  const manages = availability.canManageChannels
  const names = new Intl.ListFormat(i18n.resolvedLanguage, { type: 'conjunction' }).format(
    blocked.map((page) => page.name),
  )
  const go = (path: string) => {
    onLeave()
    navigate(path)
  }

  return (
    <div className="grid justify-items-center gap-5 px-6 py-16 text-center">
      <img src={assistantRobot} alt="" aria-hidden className="h-auto w-[96px]" />
      <div className="grid max-w-[460px] gap-2">
        <h2 className="text-heading-3 text-text-primary">
          {blocked.length ? t('noAccounts.blockedTitle', { pages: names }) : t('noAccounts.title')}
        </h2>
        <p className="text-body-sm text-text-secondary">
          {blocked.length
            ? t(manages ? 'noAccounts.blockedDescription' : 'noAccounts.blockedMember')
            : t(manages ? 'noAccounts.description' : 'noAccounts.member')}
        </p>
      </div>
      {manages ? (
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="primary"
            icon={<IconFacebook aria-hidden />}
            onClick={() => go(FACEBOOK_ROUTES.OVERVIEW)}
          >
            {blocked.length ? t('noAccounts.reconnectFacebook') : t('noAccounts.connectFacebook')}
          </Button>
          {instagramOpen ? (
            <Button
              icon={<IconInstagram aria-hidden />}
              onClick={() => go(INSTAGRAM_ROUTES.OVERVIEW)}
            >
              {t('noAccounts.connectInstagram')}
            </Button>
          ) : null}
          <Button icon={<IconTikTok aria-hidden />} onClick={() => go(TIKTOK_ROUTES.OVERVIEW)}>
            {t('noAccounts.connectTikTok')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
