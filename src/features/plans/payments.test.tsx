import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import type { MyPlan, PaymentOffers, PaymentOrder, PaymentQuote, PlanOption } from './api'
import { PLANS_ROUTES } from './config/plans.routes'
import { timeLeft, whatShrinks } from './model/payment'
import CheckoutPage from './pages/CheckoutPage'
import InvoicesPage from './pages/InvoicesPage'
import PaymentPage from './pages/PaymentPage'
import PlanPage from './pages/PlanPage'

const free: PlanOption = {
  id: 'free',
  name: 'Free',
  priceVnd: 0,
  priceUsd: 0,
  aiEnabled: true,
  aiMonthlyCredits: 30,
  maxWorkspaces: 1,
  maxBrands: 1,
  maxChannels: 3,
  maxMembers: 1,
  reportExport: false,
}
const pro: PlanOption = { ...free, id: 'pro', name: 'Pro', priceVnd: 399000, maxBrands: 3 }
const agency: PlanOption = { ...pro, id: 'agency', name: 'Agency', priceVnd: 1290000, maxBrands: 9 }
const mine = (changes: Partial<MyPlan> = {}): MyPlan => ({
  plan: free,
  usage: { workspaces: 1, brands: 1, channels: 2, members: 1, credits: 12 },
  paidUntil: null,
  creditsResetAt: '2026-12-31T17:00:00.000Z',
  state: 'ok',
  enforceAt: null,
  ...changes,
})
const quote = (planId: string, changes: Partial<PaymentQuote> = {}): PaymentQuote => ({
  planId,
  available: true,
  reason: null,
  kind: 'new',
  price: 399000,
  credit: 0,
  amount: 399000,
  ...changes,
})
const order = (changes: Partial<PaymentOrder> = {}): PaymentOrder => ({
  id: 'o1',
  code: 'SO1000001',
  planId: 'pro',
  planName: 'Pro',
  kind: 'new',
  state: 'waiting',
  price: 399000,
  credit: 0,
  amount: 399000,
  amountPaid: 0,
  refundAmount: 0,
  transfer: {
    qrCode: '00020101021238',
    bankName: 'MB Bank',
    bankBin: '970422',
    accountNumber: '0123456789',
    accountName: 'SOCIALOPS',
    note: 'SO1000001',
  },
  secondsLeft: 25 * 60,
  createdAt: '2026-12-17T03:00:00.000Z',
  paidAt: null,
  periodFrom: null,
  periodTo: null,
  invoiceCompany: null,
  invoiceNumber: null,
  invoiceFile: false,
  ...changes,
})

function mockApi(quotes: PaymentQuote[], plan = mine(), offers: Partial<PaymentOffers> = {}) {
  server.use(
    http.get('*/api/plans', () => HttpResponse.json({ data: [free, pro, agency] })),
    http.get('*/api/plans/mine', () => HttpResponse.json({ data: plan })),
    http.get('*/api/payments/offers', () =>
      HttpResponse.json({
        data: { open: true, openOrderId: null, renewFrom: null, quotes, ...offers },
      }),
    ),
  )
}
const open = (initialPath: string) =>
  renderRoutes(
    [
      { path: PLANS_ROUTES.PLAN, element: <PlanPage /> },
      { path: PLANS_ROUTES.CHECKOUT, element: <CheckoutPage /> },
      { path: PLANS_ROUTES.PAYMENT, element: <PaymentPage /> },
      { path: PLANS_ROUTES.INVOICES, element: <InvoicesPage /> },
    ],
    { initialPath },
  )

describe('buying a plan', () => {
  it('goes from the plans to the amount and then to the code', async () => {
    mockApi([quote('free', { available: false, reason: 'not_for_sale' }), quote('pro')])
    let sent: unknown
    server.use(
      http.post('*/api/payments/orders', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ data: order() })
      }),
      http.get('*/api/payments/orders/o1', () => HttpResponse.json({ data: order() })),
    )
    open(PLANS_ROUTES.PLAN)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Buy: Pro' }))
    expect(await screen.findByText('₫399,000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Get the payment code' }))
    expect(await screen.findByRole('img', { name: 'Bank transfer QR code' })).toBeInTheDocument()
    expect(sent).toEqual({ planId: 'pro', amount: 399000 })
    expect(screen.getByRole('timer')).toHaveTextContent(/^2[45]:\d\d$/)
    expect(screen.getByRole('button', { name: 'Copy: Transfer note' })).toBeInTheDocument()
  })

  it('shows what is taken off an upgrade, and asks for a whole company invoice', async () => {
    const credit = quote('agency', {
      kind: 'upgrade',
      price: 1290000,
      credit: 266000,
      amount: 1024000,
    })
    mockApi([credit], mine({ plan: pro, paidUntil: '2027-01-10T03:00:00.000Z' }))
    let posts = 0
    server.use(http.post('*/api/payments/orders', () => ((posts += 1), HttpResponse.error())))
    open('/account/plan/buy/agency')
    const user = userEvent.setup()
    expect(await screen.findByText('−₫266,000')).toBeInTheDocument()
    expect(screen.getByText('₫1,024,000')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Invoice a company' }))
    await user.type(screen.getByLabelText('Tax code'), '123')
    await user.click(screen.getByRole('button', { name: 'Get the payment code' }))
    expect(
      await screen.findByText('A Vietnamese tax code has 10 or 12 digits.'),
    ).toBeInTheDocument()
    expect(posts).toBe(0)
  })

  it('warns before paying for a plan that gives less', async () => {
    const usage = { workspaces: 1, brands: 5, channels: 2, members: 1, credits: 0 }
    mockApi([quote('pro')], mine({ plan: { ...agency, name: 'Gift', priceVnd: null }, usage }))
    open('/account/plan/buy/pro')
    expect(await screen.findByText('This plan gives less than your Gift plan')).toBeInTheDocument()
    const brands = screen.getByText('Brands').closest('div')!
    expect(within(brands).getByText('9')).toHaveClass('line-through')
    expect(within(brands).getByText('3')).toBeInTheDocument()
    expect(within(brands).getByText('In use: 5')).toBeInTheDocument()
  })

  it('offers renewing and no smaller plan while one runs', async () => {
    mockApi(
      [
        quote('pro', { available: false, reason: 'smaller', kind: null }),
        quote('agency', { kind: 'renew', price: 1290000, amount: 1290000 }),
      ],
      mine({ plan: agency, paidUntil: '2026-12-20T03:00:00.000Z' }),
      { openOrderId: 'o1' },
    )
    open(PLANS_ROUTES.PLAN)
    expect(await screen.findByText(/You are never charged automatically/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Renew' })).toBeInTheDocument()
    expect(screen.getByText('Available once your current plan ends')).toBeInTheDocument()
    expect(screen.getByText('You have an order waiting to be paid.')).toBeInTheDocument()
  })
})

describe('an order', () => {
  const show = (changes: Partial<PaymentOrder>) => {
    server.use(
      http.get('*/api/payments/orders/o1', () => HttpResponse.json({ data: order(changes) })),
    )
    open('/account/payments/o1')
  }

  it('tells how much is still missing after a part', async () => {
    show({ amountPaid: 100000 })
    expect(
      await screen.findByText('We received ₫100,000. Transfer ₫299,000 more with the same note.'),
    ).toBeInTheDocument()
    // The code asks for the whole amount, so it must not be paid again.
    expect(screen.queryByRole('img', { name: 'Bank transfer QR code' })).not.toBeInTheDocument()
  })

  it('puts the code away once its time is over', async () => {
    show({ secondsLeft: 0 })
    expect(await screen.findByText('This payment code has expired')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Bank transfer QR code' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Get a new code' })).toBeInTheDocument()
  })

  it('says the plan is ready, or that the money is being checked', async () => {
    show({
      state: 'review',
      transfer: null,
      amountPaid: 100000,
    })
    expect(await screen.findByText(/Please do not pay again/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Get a new code' })).not.toBeInTheDocument()
  })

  it('cancels and shows it', async () => {
    let state: PaymentOrder['state'] = 'waiting'
    server.use(
      http.get('*/api/payments/orders/o1', () => HttpResponse.json({ data: order({ state }) })),
      http.post('*/api/payments/orders/o1/cancel', () => {
        state = 'cancelled'
        return HttpResponse.json({ data: order({ state }) })
      }),
    )
    open('/account/payments/o1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Cancel order' }))
    const dialog = await screen.findByRole('dialog')
    expect(state).toBe('waiting')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    await waitFor(() => expect(screen.getByText('Order cancelled')).toBeInTheDocument())
  })
})

describe('the payment history', () => {
  it('lists payments, with a download only where there is an invoice', async () => {
    server.use(
      http.get('*/api/payments/orders', () =>
        HttpResponse.json({
          data: [
            order({
              id: 'a',
              state: 'done',
              amountPaid: 399000,
              invoiceNumber: 'HD-1',
              invoiceFile: true,
            }),
            order({ id: 'b', code: 'SO1000002', state: 'review', amountPaid: 1000 }),
          ],
        }),
      ),
    )
    open(PLANS_ROUTES.INVOICES)
    expect(await screen.findByText('Paid')).toBeInTheDocument()
    expect(screen.getByText(/Invoice HD-1/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Download invoice/ })).toHaveLength(1)
  })
})

describe('payment helpers', () => {
  it('counts down and stops', () => {
    expect(timeLeft(605_000, 0)).toBe('10:05')
    expect(timeLeft(1000, 1000)).toBeNull()
  })
  it('finds what gets smaller, a limit in place of none included', () => {
    const gift = { ...pro, maxChannels: null }
    expect(whatShrinks(mine({ plan: gift }), pro)).toEqual([
      { item: 'channels', from: null, to: 3, used: 2 },
    ])
    expect(whatShrinks(mine(), pro)).toEqual([])
  })
})
