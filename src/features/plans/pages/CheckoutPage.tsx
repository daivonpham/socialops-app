import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { generatePath, useNavigate, useParams } from 'react-router-dom'
import { LEGAL_URLS } from '@/features/privacy'
import { useAuth } from '@/shared/auth'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDate, formatNumber, resolveLocale } from '@/shared/i18n'
import {
  Alert,
  Button,
  Checkbox,
  Form,
  IconArrowRight,
  IconWarning,
  Input,
  SectionError,
  Spin,
  useToast,
} from '@/shared/ui'
import {
  useCreatePayment,
  useMyPlan,
  usePaymentOffers,
  usePlanOptions,
  type MyPlan,
  type PaymentInvoiceInput,
  type PaymentQuote,
  type PlanOption,
} from '../api'
import { AccountPageHeader } from '../components/AccountPageHeader'
import { PaymentAmounts } from '../components/PaymentAmounts'
import { BankLogos } from '../components/BankLogos'
import { CheckoutSteps } from '../components/CheckoutSteps'
import { CONTACT_URL, PLANS_ROUTES } from '../config/plans.routes'
import { PERIOD_DAYS, whatShrinks } from '../model/payment'

const DAY_MS = 86_400_000
const TAX_CODE = /^(?:\d{10}(?:-\d{3})?|\d{12})$/
const linkClass = 'text-link underline underline-offset-2'

/** What someone is about to pay for and why that much, before any code to pay is made. */
export default function CheckoutPage() {
  const { t } = useTranslation('plans')
  const { planId } = useParams<{ planId: string }>()
  const mine = useMyPlan()
  const options = usePlanOptions()
  const offers = usePaymentOffers()
  const queries = [mine, options, offers]
  const plan = options.data?.find((item) => item.id === planId)
  const quote = offers.data?.quotes.find((item) => item.planId === planId)

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
      <CheckoutSteps current={0} />
      <AccountPageHeader
        title={plan ? t('checkout.buy', { name: plan.name }) : t('checkout.title')}
        back={PLANS_ROUTES.PLAN}
        backLabel={t('checkout.back')}
      />
      {queries.some((query) => query.isError) ? (
        <SectionError
          title={t('loadError')}
          retryLabel={t('retry')}
          onRetry={() => queries.forEach((query) => query.isError && void query.refetch())}
        />
      ) : !mine.data || !options.data || !offers.data ? (
        <div className="flex justify-center py-12">
          <Spin size="lg" />
        </div>
      ) : plan && quote?.available && offers.data.open ? (
        <CheckoutForm mine={mine.data} plan={plan} quote={quote} />
      ) : (
        <Unavailable open={offers.data.open} reason={quote?.reason ?? null} />
      )}
    </div>
  )
}

function Unavailable({ open, reason }: { open: boolean; reason: PaymentQuote['reason'] }) {
  const { t, i18n } = useTranslation('plans')
  const navigate = useNavigate()
  const locale = resolveLocale(i18n.language)
  const text = !open
    ? 'checkout.closed'
    : reason === 'too_early'
      ? 'checkout.tooEarly'
      : reason === 'smaller'
        ? 'checkout.smaller'
        : reason === 'too_little'
          ? 'checkout.tooLittle'
          : 'checkout.notForSale'
  return (
    <Alert
      tone="info"
      variant="soft"
      title={t(text)}
      action={
        open ? (
          <Button size="sm" onClick={() => navigate(PLANS_ROUTES.PLAN)}>
            {t('checkout.back')}
          </Button>
        ) : (
          <Button size="sm" onClick={() => window.open(CONTACT_URL[locale], '_blank', 'noopener')}>
            {t('checkout.contact')}
          </Button>
        )
      }
    />
  )
}

function CheckoutForm({
  mine,
  plan,
  quote,
}: {
  mine: MyPlan
  plan: PlanOption
  quote: PaymentQuote
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const errorMessage = useApiErrorMessage('plans')
  const create = useCreatePayment()
  const [form] = Form.useForm<PaymentInvoiceInput>()
  const [withInvoice, setWithInvoice] = useState(false)
  const smaller = quote.kind === 'renew' ? [] : whatShrinks(mine, plan)
  const limit = (value: number | null) =>
    value === null ? t('page.unlimited') : formatNumber(value, locale)

  const submit = (invoice?: PaymentInvoiceInput) =>
    create.mutate(
      { planId: plan.id, amount: quote.amount, ...(invoice ? { invoice } : {}) },
      {
        onSuccess: (order) => navigate(generatePath(PLANS_ROUTES.PAYMENT, { orderId: order.id })),
        onError: (error) => toast.error({ title: errorMessage(error, t('checkout.error')) }),
      },
    )

  return (
    <Form<PaymentInvoiceInput>
      form={form}
      layout="vertical"
      initialValues={{ email: user?.email ?? '' }}
      onFinish={(values) => submit(withInvoice ? values : undefined)}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
        <div className="grid min-w-0 gap-5">
          {smaller.length ? (
            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs">
              <div className="flex items-start gap-3">
                <IconWarning
                  aria-hidden
                  className="mt-[2px] shrink-0 text-icon-md text-warning-700"
                />
                <div className="min-w-0">
                  <h2 className="text-heading-4 text-text-primary">
                    {t('checkout.less', { plan: mine.plan.name })}
                  </h2>
                  <p className="mt-1 text-body-sm text-text-tertiary">{t('checkout.lessIntro')}</p>
                </div>
              </div>
              <dl className="mt-4 divide-y divide-border-subtle">
                {smaller.map(({ item, from, to, used }) => (
                  <div
                    key={item}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
                  >
                    <dt className="text-body-sm text-text-secondary">{t(`items.${item}`)}</dt>
                    <dd className="flex items-center gap-2 text-body-sm tabular-nums">
                      {used > to ? (
                        <span className="rounded-md bg-warning-50 px-2 py-1 text-label-sm text-warning-700">
                          {t('checkout.lessUsed', { used: formatNumber(used, locale) })}
                        </span>
                      ) : null}
                      <span className="text-text-tertiary line-through">{limit(from)}</span>
                      <IconArrowRight aria-hidden className="text-text-tertiary" />
                      <span className="text-label-md text-text-primary">{limit(to)}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              {smaller.some(({ used, to }) => used > to) ? (
                <p className="mt-3 text-body-sm text-text-tertiary">{t('checkout.lessAfter')}</p>
              ) : null}
            </section>
          ) : null}

          <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs">
            <h2 className="text-heading-4 text-text-primary">{t('checkout.method')}</h2>
            <div className="mt-3 flex items-start gap-3 rounded-lg border border-brand-600 bg-brand-50 p-4">
              <span
                aria-hidden
                className="mt-[2px] flex size-4 shrink-0 items-center justify-center rounded-full border-2 border-brand-600"
              >
                <span className="size-2 rounded-full bg-brand-600" />
              </span>
              <div className="grid min-w-0 gap-3">
                <div>
                  <p className="text-label-md text-text-primary">{t('checkout.methodName')}</p>
                  <p className="mt-1 text-body-sm text-text-secondary">{t('checkout.bank')}</p>
                </div>
                <BankLogos />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={withInvoice}
                aria-label={t('checkout.invoice')}
                onChange={({ target }) => setWithInvoice(target.checked)}
              />
              <span className="text-label-md text-text-primary">{t('checkout.invoice')}</span>
            </label>
            <p className="mt-1 ps-6 text-body-sm text-text-tertiary">{t('checkout.invoiceHint')}</p>
            {withInvoice ? (
              <div className="mt-4 grid gap-x-4 sm:grid-cols-2">
                <Form.Item
                  name="company"
                  label={t('checkout.company')}
                  rules={[{ required: true, whitespace: true, message: t('checkout.required') }]}
                >
                  <Input
                    maxLength={255}
                    autoComplete="organization"
                    placeholder={t('checkout.companyPlaceholder')}
                  />
                </Form.Item>
                <Form.Item
                  name="taxCode"
                  label={t('checkout.taxCode')}
                  normalize={(value: string) => value.trim()}
                  rules={[
                    { required: true, message: t('checkout.required') },
                    { pattern: TAX_CODE, message: t('checkout.taxCodeInvalid') },
                  ]}
                >
                  <Input maxLength={14} placeholder={t('checkout.taxCodePlaceholder')} />
                </Form.Item>
                <Form.Item
                  name="address"
                  label={t('checkout.address')}
                  rules={[{ required: true, whitespace: true, message: t('checkout.required') }]}
                >
                  <Input
                    maxLength={500}
                    autoComplete="street-address"
                    placeholder={t('checkout.addressPlaceholder')}
                  />
                </Form.Item>
                <Form.Item
                  name="email"
                  label={t('checkout.email')}
                  normalize={(value: string) => value.trim()}
                  rules={[
                    { required: true, message: t('checkout.required') },
                    { type: 'email', message: t('checkout.emailInvalid') },
                  ]}
                >
                  <Input
                    type="email"
                    maxLength={320}
                    autoComplete="email"
                    placeholder={t('checkout.emailPlaceholder')}
                  />
                </Form.Item>
              </div>
            ) : null}
          </section>
        </div>

        <aside className="grid gap-4 rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-xs lg:sticky lg:top-0">
          <h2 className="text-heading-4 text-text-primary">{t('checkout.summary')}</h2>
          <dl className="grid gap-3 border-b border-border-subtle pb-4">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-body-sm text-text-secondary">{t('checkout.plan')}</dt>
              <dd className="text-end text-label-md text-text-primary">{plan.name}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-body-sm text-text-secondary">{t('checkout.period')}</dt>
              <dd className="text-end">
                <span className="block text-label-md text-text-primary">
                  {t('checkout.days', { days: PERIOD_DAYS })}
                </span>
                <span className="block text-caption text-text-tertiary">
                  {quote.kind === 'renew' && mine.paidUntil
                    ? t('checkout.periodRenew', {
                        from: formatDate(mine.paidUntil, locale),
                        to: formatDate(
                          new Date(mine.paidUntil).getTime() + PERIOD_DAYS * DAY_MS,
                          locale,
                        ),
                      })
                    : t('checkout.periodNew', {
                        to: formatDate(Date.now() + PERIOD_DAYS * DAY_MS, locale),
                      })}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-body-sm text-text-secondary">{t('checkout.account')}</dt>
              <dd className="min-w-0 truncate text-label-md text-text-primary">{user?.email}</dd>
            </div>
          </dl>
          <PaymentAmounts price={quote.price} credit={quote.credit} amount={quote.amount} />
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            htmlType="submit"
            loading={create.isPending}
          >
            {t('checkout.submit')}
          </Button>
          <p className="text-center text-caption text-text-tertiary">
            <Trans
              t={t}
              i18nKey="checkout.terms"
              components={{
                terms: (
                  <a href={LEGAL_URLS.TERMS} target="_blank" rel="noopener" className={linkClass} />
                ),
              }}
            />
          </p>
        </aside>
      </div>
    </Form>
  )
}
