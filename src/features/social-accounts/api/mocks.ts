import { http, HttpResponse } from 'msw'
import { envelope } from '@/mocks/envelope'
import type { SocialAccountCounts } from './types'

/** Counts differ per brand so switching brand visibly changes the sidebar. */
const MOCK_COUNTS: Record<string, SocialAccountCounts> = {
  'br-aurora': { facebook: 3, instagram: 2, tiktok: 5, instagramAvailable: true },
  'br-nimbus': { facebook: 0, instagram: 0, tiktok: 8, instagramAvailable: true },
  'br-solstice': { facebook: 0, instagram: 0, tiktok: 0, instagramAvailable: true },
}

export const socialAccountHandlers = [
  http.get('/api/brands/:brandId/social-accounts/counts', ({ params }) => {
    const counts = MOCK_COUNTS[String(params.brandId)]
    if (!counts) return new HttpResponse(null, { status: 404 })
    return HttpResponse.json(
      envelope(counts, `/brands/${String(params.brandId)}/social-accounts/counts`),
    )
  }),
]
