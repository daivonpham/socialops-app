export const PLANS_ROUTES = {
  PLAN: '/account/plan',
  CHECKOUT: '/account/plan/buy/:planId',
  INVOICES: '/account/invoices',
  /** payOS sends people back here too: the API builds the same address. */
  PAYMENT: '/account/payments/:orderId',
} as const

/** Where to ask for a plan while paying online is off, and for help with a payment. */
export const CONTACT_URL = {
  'vi-VN': 'https://socialops.vn/contact',
  'en-US': 'https://socialops.vn/en/contact',
} as const
