import { BRANDS_I18N } from '@/features/brands'
import { AUTH_I18N } from '@/features/auth'
import { SOCIAL_ACCOUNTS_I18N } from '@/features/social-accounts'
import { WORKSPACES_I18N } from '@/features/workspaces'
import { FACEBOOK_I18N } from '@/features/facebook'
import { INSTAGRAM_I18N } from '@/features/instagram'
import { PLANNING_I18N } from '@/features/planning'
import { TIKTOK_I18N } from '@/features/tiktok'
import { OVERVIEW_I18N } from '@/features/overview'
import { PRIVACY_I18N } from '@/features/privacy'
import { REPORTS_I18N } from '@/features/reports'
import { GOOGLE_I18N } from '@/features/google'
import { AI_CONTENT_I18N } from '@/features/ai-content'
import { AI_ADVISOR_I18N } from '@/features/ai-advisor'
import { NOTIFICATIONS_I18N } from '@/features/notifications'
import { PLANS_I18N } from '@/features/plans'
import { commonEnUS, commonViVN, errorsEnUS, errorsViVN } from '@/shared/i18n'
import { appEnUS } from './en-US'
import { appViVN } from './vi-VN'

export const defaultResources = {
  common: commonEnUS,
  errors: errorsEnUS,
  app: appEnUS,
  auth: AUTH_I18N['en-US'],
  brands: BRANDS_I18N['en-US'],
  workspaces: WORKSPACES_I18N['en-US'],
  socialAccounts: SOCIAL_ACCOUNTS_I18N['en-US'],
  facebook: FACEBOOK_I18N['en-US'],
  planning: PLANNING_I18N['en-US'],
  instagram: INSTAGRAM_I18N['en-US'],
  tiktok: TIKTOK_I18N['en-US'],
  overview: OVERVIEW_I18N['en-US'],
  privacy: PRIVACY_I18N['en-US'],
  reports: REPORTS_I18N['en-US'],
  google: GOOGLE_I18N['en-US'],
  aiContent: AI_CONTENT_I18N['en-US'],
  aiAdvisor: AI_ADVISOR_I18N['en-US'],
  notifications: NOTIFICATIONS_I18N['en-US'],
  plans: PLANS_I18N['en-US'],
} as const

export const resources = {
  'en-US': defaultResources,
  'vi-VN': {
    common: commonViVN,
    errors: errorsViVN,
    app: appViVN,
    auth: AUTH_I18N['vi-VN'],
    brands: BRANDS_I18N['vi-VN'],
    workspaces: WORKSPACES_I18N['vi-VN'],
    socialAccounts: SOCIAL_ACCOUNTS_I18N['vi-VN'],
    facebook: FACEBOOK_I18N['vi-VN'],
    planning: PLANNING_I18N['vi-VN'],
    instagram: INSTAGRAM_I18N['vi-VN'],
    tiktok: TIKTOK_I18N['vi-VN'],
    overview: OVERVIEW_I18N['vi-VN'],
    privacy: PRIVACY_I18N['vi-VN'],
    reports: REPORTS_I18N['vi-VN'],
    google: GOOGLE_I18N['vi-VN'],
    aiContent: AI_CONTENT_I18N['vi-VN'],
    aiAdvisor: AI_ADVISOR_I18N['vi-VN'],
    notifications: NOTIFICATIONS_I18N['vi-VN'],
    plans: PLANS_I18N['vi-VN'],
  },
} as const
