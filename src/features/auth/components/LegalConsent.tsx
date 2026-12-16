import { Trans } from 'react-i18next'
import { LEGAL_URLS } from '@/features/privacy'

const linkClass = 'text-text-secondary underline underline-offset-2 hover:text-text-primary'

/** "By continuing, you agree to…" line under the sign-in and sign-up forms. */
export function LegalConsent() {
  return (
    <p className="text-center text-body-sm text-text-tertiary">
      <Trans
        ns="auth"
        i18nKey="legal.consent"
        components={{
          terms: <a href={LEGAL_URLS.TERMS} className={linkClass} />,
          privacy: <a href={LEGAL_URLS.PRIVACY} className={linkClass} />,
        }}
      />
    </p>
  )
}
