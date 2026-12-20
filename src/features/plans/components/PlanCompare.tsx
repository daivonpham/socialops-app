import { useTranslation } from 'react-i18next'
import { generatePath, useNavigate } from 'react-router-dom'
import { formatNumber, resolveLocale } from '@/shared/i18n'
import { Button, IconCheck, SectionError, Spin, StatusTag } from '@/shared/ui'
import { usePaymentOffers, usePlanOptions, type PaymentOffers, type PlanOption } from '../api'
import { CONTACT_URL, PLANS_ROUTES } from '../config/plans.routes'
import { PLAN_ITEMS, planLimit, planPrice } from '../model/plan'

/** The plans on sale side by side, with the one in use marked. */
export function PlanCompare({ current }: { current: PlanOption }) {
  const { t, i18n } = useTranslation('plans')
  const options = usePlanOptions()
  const offers = usePaymentOffers()
  if (options.isPending || offers.isPending)
    return (
      <div className="flex justify-center py-8">
        <Spin />
      </div>
    )
  if (options.isError)
    return (
      <SectionError
        title={t('page.compareError')}
        retryLabel={t('retry')}
        onRetry={() => void options.refetch()}
      />
    )
  const inUsd =
    resolveLocale(i18n.language) !== 'vi-VN' && options.data.some((plan) => plan.priceUsd !== null)
  return (
    <div className="grid gap-3">
      <div className="grid gap-4 md:grid-cols-3">
        {options.data.map((plan) => (
          <PlanColumn key={plan.id} plan={plan} current={current} offers={offers.data} />
        ))}
      </div>
      {inUsd ? (
        <p className="text-caption text-text-tertiary">
          {t('page.usdNote')}{' '}
          {/* ExchangeRate-API asks for this link wherever its rates are shown. */}
          <a
            href="https://www.exchangerate-api.com"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-2"
          >
            Rates By Exchange Rate API
          </a>
        </p>
      ) : null}
    </div>
  )
}

function PlanColumn({
  plan,
  current,
  offers,
}: {
  plan: PlanOption
  current: PlanOption
  offers: PaymentOffers | undefined
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const price = planPrice(plan, locale)
  const isCurrent = plan.id === current.id
  const amount = (value: number | null) =>
    value === null ? t('page.unlimited') : formatNumber(value, locale)
  const rows = [
    ...PLAN_ITEMS.map((item) => ({ key: item, value: amount(planLimit(plan, item)) })),
    {
      key: 'credits' as const,
      value: plan.aiEnabled ? amount(plan.aiMonthlyCredits) : t('page.notIncluded'),
    },
  ]

  return (
    <section
      aria-label={t('planName', { name: plan.name })}
      className={
        'flex min-w-0 flex-col rounded-xl border bg-bg-surface p-5 shadow-xs ' +
        (isCurrent ? 'border-brand-600' : 'border-border-subtle')
      }
    >
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h3 className="truncate text-heading-4 text-text-primary">{plan.name}</h3>
        {isCurrent ? <StatusTag tone="brand">{t('page.current')}</StatusTag> : null}
      </div>
      <p className="mt-2 flex min-h-8 items-baseline gap-1">
        {price === null ? null : (
          <>
            <span className="text-heading-2 font-semibold text-text-primary tabular-nums">
              {price}
            </span>
            <span className="text-body-sm text-text-tertiary">{t('page.perMonth')}</span>
          </>
        )}
      </p>
      <dl className="mt-4 divide-y divide-border-subtle border-y border-border-subtle">
        {rows.map((row) => (
          <div key={row.key} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-body-sm text-text-secondary">{t(`items.${row.key}`)}</dt>
            <dd className="text-label-md text-text-primary tabular-nums">{row.value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-body-sm text-text-secondary">{t('items.reportExport')}</dt>
          <dd className="text-label-md text-text-primary">
            {plan.reportExport ? (
              <IconCheck aria-label={t('page.included')} className="text-success-700" />
            ) : (
              <span className="text-text-tertiary">{t('page.notIncluded')}</span>
            )}
          </dd>
        </div>
      </dl>
      <PlanAction plan={plan} current={current} offers={offers} />
    </section>
  )
}

/** What can be done about a plan: buy it here, or ask SocialOps while buying here is off. */
function PlanAction({
  plan,
  current,
  offers,
}: {
  plan: PlanOption
  current: PlanOption
  offers: PaymentOffers | undefined
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const navigate = useNavigate()
  const isCurrent = plan.id === current.id
  const isUpgrade = (plan.priceVnd ?? 0) > (current.priceVnd ?? 0)
  const box = 'mt-auto pt-5'

  // The plan in use is renewed from the card above this list.
  if (isCurrent) return null
  if (!offers?.open)
    return (
      <div className={box}>
        <Button
          className="w-full"
          variant={isUpgrade ? 'primary' : 'secondary'}
          title={t('page.contactHint')}
          aria-label={`${t(isUpgrade ? 'page.upgrade' : 'page.change')}: ${plan.name}`}
          onClick={() => window.open(CONTACT_URL[locale], '_blank', 'noopener')}
        >
          {t(isUpgrade ? 'page.upgrade' : 'page.change')}
        </Button>
      </div>
    )

  const quote = offers.quotes.find((item) => item.planId === plan.id)
  if (quote?.available) {
    const label = t(quote.kind === 'upgrade' ? 'page.upgrade' : 'page.buy')
    return (
      <div className={box}>
        <Button
          className="w-full"
          variant="primary"
          aria-label={`${label}: ${plan.name}`}
          onClick={() => navigate(generatePath(PLANS_ROUTES.CHECKOUT, { planId: plan.id }))}
        >
          {label}
        </Button>
      </div>
    )
  }
  return quote?.reason === 'smaller' || quote?.reason === 'too_little' ? (
    <p className={`${box} text-center text-body-sm text-text-tertiary`}>
      {t(quote.reason === 'smaller' ? 'page.smaller' : 'page.tooLittle')}
    </p>
  ) : null
}
