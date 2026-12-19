import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@/shared/i18n'
import { formatVnd } from '../model/payment'

/** How the amount to pay is worked out. */
export function PaymentAmounts({
  price,
  credit,
  amount,
}: {
  price: number
  credit: number
  amount: number
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  return (
    <dl className="grid gap-3">
      {credit > 0 ? (
        <>
          <Row label={t('checkout.price')} value={formatVnd(price, locale)} />
          <Row label={t('checkout.credit')} value={`−${formatVnd(credit, locale)}`} />
        </>
      ) : null}
      <div
        className={
          'flex items-baseline justify-between gap-4 ' +
          (credit > 0 ? 'border-t border-border-subtle pt-3' : '')
        }
      >
        <dt className="text-label-md text-text-primary">{t('checkout.total')}</dt>
        <dd className="text-heading-3 font-semibold text-text-primary tabular-nums">
          {formatVnd(amount, locale)}
        </dd>
      </div>
    </dl>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-body-sm text-text-secondary">{label}</dt>
      <dd className="text-label-md text-text-primary tabular-nums">{value}</dd>
    </div>
  )
}
