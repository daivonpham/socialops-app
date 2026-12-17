export const PLANS_ROUTES = {
  PLAN: '/account/plan',
  INVOICES: '/account/invoices',
} as const

/** Until paying online exists, changing plan starts with a message to SocialOps. */
export const CONTACT_URL = {
  'vi-VN': 'https://socialops.vn/contact',
  'en-US': 'https://socialops.vn/en/contact',
} as const
