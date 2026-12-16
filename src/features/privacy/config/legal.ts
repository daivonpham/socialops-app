/** Public legal pages; Meta and Google link here, so the paths must stay stable. */
export const LEGAL_ROUTES = {
  PRIVACY: '/privacy',
  TERMS: '/terms',
} as const

/** Canonical legal documents live on the public SocialOps website. */
export const LEGAL_URLS = {
  PRIVACY: 'https://socialops.vn/privacy',
  TERMS: 'https://socialops.vn/terms',
} as const

/** Who runs SocialOps and how to reach them, printed on both legal pages. */
export const LEGAL_CONTACT = {
  operator: 'SOCIALOPS COMPANY LIMITED',
  email: 'contact@socialops.vn',
  phone: '+84 966 822 614',
} as const

/** Bump when the text of either page changes. */
export const LEGAL_UPDATED_AT = '2026-12-16'
