import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { generatePath, useNavigate } from 'react-router-dom'
import { formatDate, formatDateTime, resolveLocale } from '@/shared/i18n'
import { Button, IconPlan, NoticeAlert, SectionError, Spin, StatusTag } from '@/shared/ui'
import { useMyPlan, usePaymentOffers } from '../api'
import { PlanCompare } from '../components/PlanCompare'
import { PlanKeepEditor } from '../components/PlanKeepEditor'
import { PlanUsage } from '../components/PlanUsage'
import { PLANS_ROUTES } from '../config/plans.routes'
import { planPrice } from '../model/plan'

/** The signed-in person's own plan: what it gives, what is used, what to keep, what else there is. */
export default function PlanPage() {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const navigate = useNavigate()
  const query = useMyPlan()
  const offers = usePaymentOffers().data
  if (query.isPending)
    return (
      <div className="flex justify-center py-12">
        <Spin size="lg" />
      </div>
    )
  if (query.isError)
    return (
      <SectionError
        title={t('loadError')}
        retryLabel={t('retry')}
        onRetry={() => void query.refetch()}
      />
    )
  const mine = query.data
  const { plan } = mine
  const price = planPrice(plan, locale)
  const renewal = offers?.open
    ? offers.quotes.find((quote) => quote.planId === plan.id && quote.kind === 'renew')
    : undefined
  const openOrderId = offers?.openOrderId

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-heading-2 font-semibold text-text-primary">{t('page.title')}</h1>
        <p className="mt-1 text-body-md text-text-tertiary">{t('page.description')}</p>
      </header>

      {openOrderId ? (
        <NoticeAlert
          noticeKey={`open-order:${openOrderId}`}
          tone="info"
          title={t('page.openOrder')}
          action={
            <Button
              size="sm"
              onClick={() => navigate(generatePath(PLANS_ROUTES.PAYMENT, { orderId: openOrderId }))}
            >
              {t('page.openOrderSee')}
            </Button>
          }
        />
      ) : null}

      <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b border-border-subtle pb-5">
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-icon-lg text-brand-700"
          >
            <IconPlan />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-heading-3 text-text-primary">
                {t('planName', { name: plan.name })}
              </h2>
              <StatusTag tone="brand">{t('page.current')}</StatusTag>
            </div>
            {mine.paidUntil ? (
              <p className="mt-1 text-body-sm text-text-secondary">
                {t('page.paidUntil', { date: formatDateTime(mine.paidUntil, locale) })}
              </p>
            ) : null}
            {plan.aiEnabled &&
            plan.aiMonthlyCredits !== null &&
            mine.creditsResetAt !== mine.paidUntil ? (
              <p className="mt-1 text-body-sm text-text-tertiary">
                {t('page.creditsReset', { date: formatDate(mine.creditsResetAt, locale) })}
              </p>
            ) : null}
          </div>
          {price ? (
            <p className="w-full text-heading-3 text-text-primary tabular-nums sm:w-auto">
              {price}{' '}
              <span className="text-body-sm font-normal text-text-tertiary">
                {t('page.perMonth')}
              </span>
            </p>
          ) : null}
          {renewal ? (
            <Button
              variant="primary"
              onClick={() => navigate(generatePath(PLANS_ROUTES.CHECKOUT, { planId: plan.id }))}
            >
              {t('page.renew')}
            </Button>
          ) : null}
        </div>
        <div className="pt-5">
          <PlanUsage mine={mine} />
        </div>
      </section>

      {mine.state === 'ok' ? null : (
        <Section
          title={t(mine.state === 'grace' ? 'keep.title' : 'keep.lockedTitle')}
          description={
            mine.state === 'locked' ? t('keep.lockedDescription', { plan: plan.name }) : undefined
          }
        >
          <PlanKeepEditor mine={mine} />
        </Section>
      )}

      <Section title={t('page.compareTitle')}>
        <PlanCompare current={plan} />
      </Section>
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section>
      <h2 className="text-heading-4 text-text-primary">{title}</h2>
      {description ? <p className="mt-1 text-body-sm text-text-tertiary">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}
