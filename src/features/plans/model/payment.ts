import type { AppLocale } from '@/shared/i18n'
import type { StatusTone } from '@/shared/ui'
import type { MyPlan, PaymentState, PlanOption } from '../api'
import { PLAN_ITEMS, planLimit, type PlanItem } from './plan'

export const PERIOD_DAYS = 30

/** What is paid is always in đồng, whatever the language. */
export const formatVnd = (amount: number, locale: AppLocale): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'VND' }).format(amount)

export const PAYMENT_TONE: Record<PaymentState, StatusTone> = {
  waiting: 'info',
  checking: 'info',
  review: 'warning',
  done: 'success',
  expired: 'neutral',
  cancelled: 'neutral',
  failed: 'neutral',
  refunded: 'neutral',
}

export type SmallerItem = {
  item: PlanItem | 'credits'
  from: number | null
  to: number
  used: number
}

/** What `next` gives less of than the plan in use, to be said before anyone pays. */
export function whatShrinks({ plan, usage }: MyPlan, next: PlanOption): SmallerItem[] {
  const credits = (option: PlanOption) => (option.aiEnabled ? option.aiMonthlyCredits : 0)
  const rows = [
    ...PLAN_ITEMS.map((item) => ({
      item,
      from: planLimit(plan, item),
      to: planLimit(next, item),
      used: usage[item],
    })),
    { item: 'credits' as const, from: credits(plan), to: credits(next), used: 0 },
  ]
  return rows.flatMap(({ to, ...row }) =>
    to !== null && (row.from === null || to < row.from) ? [{ ...row, to }] : [],
  )
}

/** "09:05" until then; null once it has passed. */
export function timeLeft(until: number, now: number): string | null {
  const seconds = Math.ceil((until - now) / 1000)
  if (seconds <= 0) return null
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`
}
