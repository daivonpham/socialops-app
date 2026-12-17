/** What a plan allows. `null` means no limit. */
export type PlanOption = {
  id: string
  name: string
  priceVnd: number | null
  /** What `priceVnd` comes to at the day's exchange rate; null while there is no rate. */
  priceUsd: number | null
  aiEnabled: boolean
  aiMonthlyCredits: number | null
  maxWorkspaces: number | null
  maxBrands: number | null
  maxChannels: number | null
  maxMembers: number | null
  reportExport: boolean
}

export type PlanUsage = {
  workspaces: number
  brands: number
  channels: number
  /** People who can work, with pending invitations; Viewers are free. */
  members: number
  credits: number
}

/** The signed-in person's own plan, with what they use of it across every Workspace they own. */
export type MyPlan = {
  plan: PlanOption
  usage: PlanUsage
  creditsResetAt: string
  /** `grace`: over the plan, with days left to choose what to keep. `locked`: those days are over. */
  state: 'ok' | 'grace' | 'locked'
  enforceAt: string | null
}

type PlanItemBase = {
  id: string
  name: string
  /** Stays open under the plan. */
  kept: boolean
}
export type PlanChannelItem = PlanItemBase & { provider: 'facebook' | 'tiktok' }
export type PlanBrandItem = PlanItemBase & { channels: PlanChannelItem[] }
export type PlanWorkspaceItem = PlanItemBase & { brands: PlanBrandItem[] }

export type KeepPlanItemsInput = {
  workspaceIds: string[]
  brandIds: string[]
  channelIds: string[]
}

/** The plan a Workspace is under, which is its Owner's. Every member can read this much. */
export type WorkspacePlan = {
  planName: string
  isOwner: boolean
  reportExport: boolean
  workspaceLocked: boolean
  lockedBrandIds: string[]
  lockedChannelIds: string[]
}
