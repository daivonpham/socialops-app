import type { AppLocale } from '@/shared/i18n'
import type { KeepPlanItemsInput, MyPlan, PlanOption, PlanWorkspaceItem } from '../api/types'

export const PLAN_ITEMS = ['workspaces', 'brands', 'channels', 'members'] as const
/** What a plan counts. */
export type PlanItem = (typeof PLAN_ITEMS)[number]
/** What a plan can stand in the way of. */
export type PlanNeed = PlanItem | 'reportExport'

const LIMIT_KEY = {
  workspaces: 'maxWorkspaces',
  brands: 'maxBrands',
  channels: 'maxChannels',
  members: 'maxMembers',
} as const satisfies Record<PlanItem, keyof PlanOption>

export const planLimit = (plan: PlanOption, item: PlanItem): number | null => plan[LIMIT_KEY[item]]

/** How many more fit; `null` when there is no limit. */
export function planRoom({ plan, usage }: MyPlan, item: PlanItem): number | null {
  const limit = planLimit(plan, item)
  return limit === null ? null : Math.max(0, limit - usage[item])
}

/** The cheapest plan that gives what the current one does not; plans come cheapest first. */
export function planWithMore(
  plans: PlanOption[],
  current: PlanOption,
  need: PlanNeed,
): PlanOption | undefined {
  if (need === 'reportExport') return plans.find((plan) => plan.reportExport)
  const limit = planLimit(current, need)
  if (limit === null) return undefined
  return plans.find((plan) => {
    const offered = planLimit(plan, need)
    return plan.id !== current.id && (offered === null || offered > limit)
  })
}

/**
 * Đồng in Vietnamese; in other languages the dollars it comes to at the day's rate, or đồng again
 * while there is no rate. `null` when the plan has no price set.
 */
export function planPrice(plan: PlanOption, locale: AppLocale): string | null {
  if (plan.priceVnd === null) return null
  const inUsd = locale !== 'vi-VN' && plan.priceUsd !== null
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: inUsd ? 'USD' : 'VND',
    maximumFractionDigits: 0,
  }).format(inUsd ? plan.priceUsd! : plan.priceVnd)
}

/** The ids ticked to stay open, whatever their level. */
export type KeptIds = ReadonlySet<string>

export function keptIds(workspaces: PlanWorkspaceItem[]): KeptIds {
  const ids = new Set<string>()
  for (const workspace of workspaces) {
    if (workspace.kept) ids.add(workspace.id)
    for (const brand of workspace.brands) {
      if (brand.kept) ids.add(brand.id)
      for (const channel of brand.channels) if (channel.kept) ids.add(channel.id)
    }
  }
  return ids
}

/**
 * Ticks or unticks one item. A channel only stays in a Brand that stays, and a Brand in a
 * Workspace that stays: ticking brings the parents along, unticking drops what is inside.
 */
export function toggleKept(
  workspaces: PlanWorkspaceItem[],
  kept: KeptIds,
  id: string,
  on: boolean,
): KeptIds {
  const next = new Set(kept)
  const set = (item: string) => (on ? next.add(item) : next.delete(item))
  for (const workspace of workspaces) {
    if (workspace.id === id) {
      set(id)
      if (!on)
        for (const brand of workspace.brands) {
          next.delete(brand.id)
          for (const channel of brand.channels) next.delete(channel.id)
        }
      return next
    }
    for (const brand of workspace.brands) {
      const channel = brand.channels.find((item) => item.id === id)
      if (brand.id !== id && !channel) continue
      set(id)
      if (on) next.add(workspace.id).add(brand.id)
      else if (!channel) for (const item of brand.channels) next.delete(item.id)
      return next
    }
  }
  return next
}

export function keepInput(workspaces: PlanWorkspaceItem[], kept: KeptIds): KeepPlanItemsInput {
  const ids = (items: Array<{ id: string }>) =>
    items.filter((item) => kept.has(item.id)).map((item) => item.id)
  const brands = workspaces.flatMap((workspace) => workspace.brands)
  return {
    workspaceIds: ids(workspaces),
    brandIds: ids(brands),
    channelIds: ids(brands.flatMap((brand) => brand.channels)),
  }
}
