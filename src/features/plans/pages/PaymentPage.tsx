import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { generatePath, useNavigate, useParams } from 'react-router-dom'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDateTime, resolveLocale } from '@/shared/i18n'
import {
  Alert,
  Button,
  ConfirmDialog,
  IconCheckCircle,
  IconClock,
  IconInfo,
  IconInvoice,
  IconRefresh,
  IconWarning,
  IconXCircle,
  SectionError,
  Spin,
  useToast,
} from '@/shared/ui'
import {
  useCancelPayment,
  usePayment,
  useRefreshPayments,
  useRefreshPlan,
  type PaymentOrder,
} from '../api'
import { CheckoutSteps } from '../components/CheckoutSteps'
import { TransferDetails } from '../components/TransferDetails'
import { CONTACT_URL, PLANS_ROUTES } from '../config/plans.routes'
import { formatVnd, timeLeft } from '../model/payment'

/**
 * One order, from its code to pay to the plan being open. It follows what the API says by itself,
 * so nobody has to press "I have paid", and reloading always shows where things stand.
 */
export default function PaymentPage() {
  const { t } = useTranslation('plans')
  const { orderId = '' } = useParams<{ orderId: string }>()
  const query = usePayment(orderId)
  const refreshPlan = useRefreshPlan()
  const refreshPayments = useRefreshPayments()
  const state = query.data?.state
  const seen = useRef(state)
  useEffect(() => {
    if (state !== seen.current) {
      void refreshPayments()
      if (state === 'done') void refreshPlan()
    }
    seen.current = state
  })

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6">
      <CheckoutSteps current={query.data ? stepOf(query.data.state) : 1} />
      {query.data ? (
        <section
          className={
            // Only the code to pay sits in a card; how it ended stands on the page.
            query.data.state === 'waiting' && query.data.transfer
              ? 'rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs'
              : undefined
          }
        >
          {query.data.state === 'waiting' && query.data.transfer ? (
            <Waiting
              order={query.data}
              transfer={query.data.transfer}
              until={query.dataUpdatedAt + query.data.secondsLeft * 1000}
              onTimeUp={() => void query.refetch()}
            />
          ) : (
            <Outcome order={query.data} />
          )}
        </section>
      ) : query.isError ? (
        <SectionError
          title={t('payment.loadError')}
          retryLabel={t('retry')}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="flex justify-center py-12">
          <Spin size="lg" />
        </div>
      )}
    </div>
  )
}

/** Paid and open: every step ticked. Money in and being looked at: the last one under way. */
const stepOf = (state: PaymentOrder['state']) =>
  state === 'done' ? 3 : state === 'checking' || state === 'review' ? 2 : 1

/** Under this much time left, the clock turns to a warning. */
const HURRY_MS = 5 * 60_000
const STEPS = ['open', 'scan', 'auto'] as const

function Waiting({
  order,
  transfer,
  until,
  onTimeUp,
}: {
  order: PaymentOrder
  transfer: NonNullable<PaymentOrder['transfer']>
  /** When the code runs out, by the clock of this device. */
  until: number
  onTimeUp: () => void
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const toast = useToast()
  const errorMessage = useApiErrorMessage('plans')
  const cancel = useCancelPayment()
  const [asking, setAsking] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const left = timeLeft(until, now)
  const over = left === null
  const partly = order.amountPaid > 0
  const timeUp = useRef(onTimeUp)
  useEffect(() => {
    timeUp.current = onTimeUp
  })
  useEffect(() => {
    if (over) timeUp.current()
  }, [over])
  // The code is put away the second it runs out, without waiting for the API to say so.
  if (over) return <Outcome order={{ ...order, state: 'expired' }} />

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-heading-4 text-text-primary">
            {t(partly ? 'payment.rest' : 'payment.scan')}
          </h2>
          <p className="mt-1 text-body-sm text-text-tertiary">
            {t('payment.order', { code: order.code, plan: order.planName })}
          </p>
        </div>
        <p
          className={
            'inline-flex items-center gap-2 rounded-md px-3 py-1 text-label-md tabular-nums ' +
            (until - now < HURRY_MS
              ? 'bg-warning-50 text-warning-700'
              : 'bg-brand-50 text-brand-700')
          }
        >
          <IconClock aria-hidden />
          <span className="sr-only">{t('payment.timeLeft')}</span>
          <span role="timer">{left}</span>
        </p>
      </div>
      {partly ? (
        <Alert
          tone="warning"
          variant="soft"
          title={t('payment.partly', {
            paid: formatVnd(order.amountPaid, locale),
            left: formatVnd(order.amount - order.amountPaid, locale),
          })}
        />
      ) : null}
      <TransferDetails order={order} transfer={transfer} />
      {partly ? null : (
        <ol className="grid gap-3 rounded-lg bg-bg-surface-subtle p-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-action-primary text-label-sm text-text-inverse">
                {index + 1}
              </span>
              <span className="text-body-sm text-text-secondary">{t(`payment.steps.${step}`)}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <p className="inline-flex items-center gap-2 text-body-sm text-text-secondary">
          <Spin size="sm" />
          {t('payment.waiting')}
        </p>
        {/* Money already came, so there is nothing left to cancel. */}
        {partly ? null : <Button onClick={() => setAsking(true)}>{t('payment.cancel')}</Button>}
        <ConfirmDialog
          open={asking}
          tone="destructive"
          icon={<IconXCircle aria-hidden />}
          title={t('payment.cancelTitle', { code: order.code })}
          description={t('payment.cancelDescription')}
          confirmLabel={t('payment.cancelConfirm')}
          cancelLabel={t('payment.cancelKeep')}
          loading={cancel.isPending}
          onConfirm={() =>
            cancel.mutate(order.id, {
              onSettled: () => setAsking(false),
              onError: (error) =>
                toast.error({ title: errorMessage(error, t('payment.cancelError')) }),
            })
          }
          onClose={() => setAsking(false)}
        />
      </div>
    </div>
  )
}

function Outcome({ order }: { order: PaymentOrder }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const navigate = useNavigate()
  // The icon alone, in the colour of what happened.
  const view: Record<PaymentOrder['state'], { icon: ReactNode; tone: string }> = {
    waiting: { icon: <Spin />, tone: '' },
    checking: { icon: <Spin />, tone: '' },
    review: {
      icon: <IconInfo aria-hidden />,
      tone: 'text-warning-700',
    },
    done: {
      icon: <IconCheckCircle aria-hidden />,
      tone: 'text-success-700',
    },
    expired: {
      icon: <IconClock aria-hidden />,
      tone: 'text-warning-700',
    },
    cancelled: {
      icon: <IconXCircle aria-hidden />,
      tone: 'text-error-700',
    },
    failed: {
      icon: <IconWarning aria-hidden />,
      tone: 'text-error-700',
    },
    refunded: {
      icon: <IconRefresh aria-hidden />,
      tone: 'text-info-700',
    },
  }
  const { icon, tone } = view[order.state]
  const again = ['expired', 'cancelled', 'failed'].includes(order.state)
  const plan = () => navigate(PLANS_ROUTES.PLAN)

  return (
    <div className="grid justify-items-center gap-5 py-10 text-center" aria-live="polite">
      <span className={`flex text-[56px] leading-none ${tone}`}>{icon}</span>
      <div className="grid w-full max-w-lg gap-5">
        <div>
          <h2 className="text-heading-3 text-text-primary">
            {t(`payment.state.${order.state}.title`, { plan: order.planName })}
          </h2>
          <p className="mt-2 text-body-md text-text-secondary">
            {t(`payment.state.${order.state}.body`, {
              plan: order.planName,
              code: order.code,
              paid: formatVnd(order.amountPaid, locale),
              refund: formatVnd(order.refundAmount, locale),
              until: order.periodTo ? formatDateTime(order.periodTo, locale) : '',
            })}
          </p>
        </div>
        {order.state === 'done' ? <Receipt order={order} /> : null}
        <div className="grid auto-cols-fr grid-flow-col gap-3">
          {order.state === 'review' ? (
            <Button
              variant="primary"
              onClick={() => window.open(CONTACT_URL[locale], '_blank', 'noopener')}
            >
              {t('checkout.contact')}
            </Button>
          ) : null}
          {again ? (
            <Button
              variant="primary"
              onClick={() =>
                navigate(generatePath(PLANS_ROUTES.CHECKOUT, { planId: order.planId }))
              }
            >
              {t('payment.again')}
            </Button>
          ) : null}
          {order.state === 'done' ? (
            <Button
              icon={<IconInvoice aria-hidden />}
              onClick={() => navigate(PLANS_ROUTES.INVOICES)}
            >
              {t('payment.seeInvoices')}
            </Button>
          ) : null}
          <Button variant={order.state === 'done' ? 'primary' : 'secondary'} onClick={plan}>
            {t('payment.seePlan')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** What was bought, as a receipt to keep. */
function Receipt({ order }: { order: PaymentOrder }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const rows: Array<[string, string]> = [
    [t('payment.receipt.code'), order.code],
    [t('payment.receipt.plan'), order.planName],
    [t('payment.receipt.paid'), formatVnd(order.amountPaid, locale)],
    ...(order.paidAt
      ? [[t('payment.receipt.paidAt'), formatDateTime(order.paidAt, locale)] as [string, string]]
      : []),
    ...(order.periodFrom && order.periodTo
      ? [
          [
            t('payment.receipt.period'),
            `${formatDateTime(order.periodFrom, locale)} – ${formatDateTime(order.periodTo, locale)}`,
          ] as [string, string],
        ]
      : []),
  ]
  return (
    <dl className="w-full divide-y divide-border-subtle text-start">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-3">
          <dt className="shrink-0 text-body-sm text-text-secondary">{label}</dt>
          <dd className="min-w-0 text-end text-label-md text-text-primary tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
