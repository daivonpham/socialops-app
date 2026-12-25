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
  /** When the plan ends unless it is renewed; null for one without an end. */
  paidUntil: string | null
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
export type PlanChannelItem = PlanItemBase & { provider: 'facebook' | 'instagram' | 'tiktok' }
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

/** What someone would pay for a plan now; `amount` is `price` less `credit`, in đồng. */
export type PaymentQuote = {
  planId: string
  available: boolean
  reason: 'too_early' | 'smaller' | 'not_for_sale' | 'too_little' | null
  kind: 'new' | 'renew' | 'upgrade' | null
  price: number
  credit: number
  amount: number
}

export type PaymentOffers = {
  /** Whether plans can be bought in the app now. */
  open: boolean
  openOrderId: string | null
  renewFrom: string | null
  quotes: PaymentQuote[]
}

export type PaymentInvoiceInput = {
  company: string
  taxCode: string
  address: string
  email: string
}

export type CreatePaymentInput = {
  planId: string
  /** What the person was shown; the API refuses it when the price has changed. */
  amount: number
  invoice?: PaymentInvoiceInput
}

export type PaymentState =
  | 'waiting'
  /** Paid, and the plan is about to open. */
  | 'checking'
  /** Money came, and SocialOps is looking into it. */
  | 'review'
  | 'done'
  | 'expired'
  | 'cancelled'
  | 'failed'
  | 'refunded'

export type PaymentOrder = {
  id: string
  code: string
  planId: string
  planName: string
  kind: 'new' | 'renew' | 'upgrade'
  state: PaymentState
  price: number
  credit: number
  amount: number
  amountPaid: number
  refundAmount: number
  /** Only while the order waits to be paid. */
  transfer: {
    qrCode: string
    bankName: string | null
    /** Napas code of the bank, to show its logo. */
    bankBin: string | null
    accountNumber: string
    accountName: string
    note: string
  } | null
  /** Until the code runs out, as the API counts it: the clock here may be wrong. */
  secondsLeft: number
  createdAt: string
  paidAt: string | null
  periodFrom: string | null
  periodTo: string | null
  invoiceCompany: string | null
  invoiceNumber: string | null
  invoiceFile: boolean
}
