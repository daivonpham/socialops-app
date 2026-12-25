import type { StatusTone } from '@/shared/ui'
import type { InstagramAccountDto, InstagramAccountHealth } from '../api'

export const HEALTH_TONE: Record<InstagramAccountHealth, StatusTone> = {
  connected: 'success',
  token_expiring: 'warning',
  permission_missing: 'error',
  reconnect_required: 'error',
}

/** Fixed in Instagram; logging in again changes nothing. */
export const needsProfessional = (account: Pick<InstagramAccountDto, 'issue'>): boolean =>
  account.issue === 'not_professional'
