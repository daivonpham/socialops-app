import { AUTH_ROUTES } from '@/features/auth/config/auth.routes'
import { FACEBOOK_ROUTES } from '@/features/facebook/config/facebook.routes'
import { INSTAGRAM_ROUTES } from '@/features/instagram/config/instagram.routes'
import { TIKTOK_ROUTES } from '@/features/tiktok/config/tiktok.routes'
import { PLANS_ROUTES } from '@/features/plans/config/plans.routes'
import { WORKSPACES_ROUTES } from '@/features/workspaces/config/workspaces.routes'
import { LEGAL_ROUTES } from '@/features/privacy/config/legal'

/** Single source of route paths — never hard-code path strings elsewhere. */
export const ROUTES = {
  ROOT: '/',
  LOGIN: AUTH_ROUTES.LOGIN,
  REGISTER: AUTH_ROUTES.REGISTER,
  FORGOT_PASSWORD: AUTH_ROUTES.FORGOT_PASSWORD,
  RESET_PASSWORD: AUTH_ROUTES.RESET_PASSWORD,
  VERIFY_EMAIL: AUTH_ROUTES.VERIFY_EMAIL,
  GOOGLE_CALLBACK: AUTH_ROUTES.GOOGLE_CALLBACK,
  INVITATION: AUTH_ROUTES.INVITATION,
  /** Facebook login returns here for Facebook and for Instagram (`target=instagram`). */
  FACEBOOK_CALLBACK: '/auth/facebook/callback',
  /** Meta links users here after a data deletion request; must stay public and stable. */
  FACEBOOK_DATA_DELETION: '/facebook/data-deletion',
  /** Public legal pages, linked from sign-in and from the Meta and Google app settings. */
  PRIVACY: LEGAL_ROUTES.PRIVACY,
  TERMS: LEGAL_ROUTES.TERMS,
  /** Printed into report PDFs by headless Chromium; public, authorized by a one-time token. */
  REPORT_PRINT: '/reports/print',
  TIKTOK_CALLBACK: '/auth/tiktok/callback',
  INSTAGRAM_CALLBACK: '/auth/instagram/callback',
  /** Google consent for Sheets exports returns here (in a popup) via the API. */
  GOOGLE_SHEETS_CALLBACK: '/auth/google-sheets/callback',
  CHANGE_PASSWORD: AUTH_ROUTES.CHANGE_PASSWORD,
  /** Everything about the person and what they pay for, outside any Workspace. */
  ACCOUNT: '/account',
  PROFILE: '/account/profile',
  WORKSPACES: WORKSPACES_ROUTES.LIST,
  ALL_PLATFORMS: '/all-platforms',
  PLATFORM: '/platforms/:platform',
  PLATFORM_OVERVIEW: '/platforms/:platform/overview',
  PLATFORM_PLANNING: '/platforms/:platform/planning',
  PLATFORM_PLANNING_CREATE: '/platforms/:platform/planning/create',
  PLATFORM_PLANNING_EDIT: '/platforms/:platform/planning/:contentId/edit',
  FACEBOOK_OVERVIEW: FACEBOOK_ROUTES.OVERVIEW,
  FACEBOOK_POST_DETAIL: FACEBOOK_ROUTES.POST_DETAIL,
  INSTAGRAM_OVERVIEW: INSTAGRAM_ROUTES.OVERVIEW,
  INSTAGRAM_POST_DETAIL: INSTAGRAM_ROUTES.POST_DETAIL,
  TIKTOK_OVERVIEW: TIKTOK_ROUTES.OVERVIEW,
  TIKTOK_VIDEO_DETAIL: TIKTOK_ROUTES.VIDEO_DETAIL,
  REPORTS: '/reports',
  REPORTS_NEW: '/reports/new',
  REPORTS_DETAIL: '/reports/:reportId',
  MEMBERS: '/members',
  PLAN: PLANS_ROUTES.PLAN,
  CHECKOUT: PLANS_ROUTES.CHECKOUT,
  INVOICES: PLANS_ROUTES.INVOICES,
  PAYMENT: PLANS_ROUTES.PAYMENT,
  /** Where these screens were before; emails already sent still link to `/plan`. */
  OLD_PROFILE: '/profile',
  OLD_PLAN: '/plan',
} as const
