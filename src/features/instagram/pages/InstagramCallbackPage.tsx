import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SOCIAL_ACCOUNT_QUERY_KEYS } from '@/features/social-accounts'
import { CodedError, parseErrorCode } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Button, InstagramLogo, Spin, useToast } from '@/shared/ui'
import { INSTAGRAM_QUERY_KEYS } from '../api'
import { INSTAGRAM_ROUTES } from '../config/instagram.routes'

/**
 * Where Instagram's login ends. In a popup it hands the result to the Instagram screen and closes;
 * without one it goes there itself, to choose the accounts.
 */
export default function InstagramCallbackPage() {
  const { t } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const client = useQueryClient()
  const brandId = params.get('brandId')
  const connectionId = params.get('connectionId')
  const autoConnected = params.get('autoConnected') === 'true'
  const restoredAccounts = Number(params.get('restoredAccounts') ?? 0)
  const error = params.get('error')
  const failed = Boolean(error) || !brandId || !connectionId
  const isPopup = Boolean(window.opener && window.opener !== window)
  const handled = useRef(false)
  const { workspaceId } = useActiveWorkspace()
  const { selectBrand } = useActiveBrand()

  useEffect(() => {
    if (handled.current) return
    handled.current = true
    if (isPopup) {
      window.opener.postMessage(
        {
          type: 'socialops.instagram.oauth',
          brandId,
          connectionId,
          autoConnected,
          restoredAccounts,
          error,
        },
        window.location.origin,
      )
      window.close()
      return
    }
    if (error === 'INSTAGRAM_OAUTH_CANCELLED') {
      toast.info({ title: t('oauth.cancelled') })
      navigate(INSTAGRAM_ROUTES.OVERVIEW, { replace: true })
      return
    }
    if (error || !brandId || !connectionId) {
      toast.error({
        title: errorMessage(
          new CodedError(parseErrorCode(error, 'INSTAGRAM_OAUTH_FAILED')),
          t('oauth.failed'),
        ),
      })
      return
    }
    if (workspaceId) selectBrand(workspaceId, brandId)
    void client.invalidateQueries({ queryKey: INSTAGRAM_QUERY_KEYS.root(brandId) })
    void client.invalidateQueries({ queryKey: SOCIAL_ACCOUNT_QUERY_KEYS.counts(brandId) })
    if (autoConnected) toast.success({ title: t('oauth.connected') })
    navigate(
      autoConnected
        ? INSTAGRAM_ROUTES.OVERVIEW
        : `${INSTAGRAM_ROUTES.OVERVIEW}?${new URLSearchParams({ connectionId })}`,
      { replace: true },
    )
  }, [
    autoConnected,
    brandId,
    client,
    connectionId,
    error,
    errorMessage,
    isPopup,
    navigate,
    restoredAccounts,
    selectBrand,
    t,
    toast,
    workspaceId,
  ])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-bg-page p-6">
      <InstagramLogo aria-hidden className="text-icon-lg" />
      {failed ? (
        <Button onClick={() => navigate(INSTAGRAM_ROUTES.OVERVIEW)}>{t('oauth.back')}</Button>
      ) : (
        <div className="flex items-center gap-3 text-body-sm text-text-secondary">
          <Spin size="lg" />
          {t('oauth.completing')}
        </div>
      )}
    </div>
  )
}
