import { useEffect } from 'react'
import { Spin } from '@/shared/ui'
import { LEGAL_URLS } from '../config/legal'

function ExternalLegalRedirectPage({ url }: { url: string }) {
  useEffect(() => {
    window.location.replace(url)
  }, [url])

  return (
    <main className="grid min-h-screen place-items-center bg-bg-page">
      <Spin />
    </main>
  )
}

export function PrivacyRedirectPage() {
  return <ExternalLegalRedirectPage url={LEGAL_URLS.PRIVACY} />
}

export function TermsRedirectPage() {
  return <ExternalLegalRedirectPage url={LEGAL_URLS.TERMS} />
}
