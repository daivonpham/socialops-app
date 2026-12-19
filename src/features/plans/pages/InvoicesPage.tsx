import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { generatePath, Link } from 'react-router-dom'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDate, resolveLocale } from '@/shared/i18n'
import { saveFile } from '@/shared/lib/openFile'
import {
  Button,
  IconDownloadLine,
  IconInvoice,
  SectionError,
  Spin,
  StatusTag,
  useToast,
} from '@/shared/ui'
import { getInvoiceUrl, usePayments, type PaymentOrder } from '../api'
import { PLANS_ROUTES } from '../config/plans.routes'
import { formatVnd, PAYMENT_TONE } from '../model/payment'

/** Every payment someone made, with its invoice once SocialOps has issued one. */
export default function InvoicesPage() {
  const { t } = useTranslation('plans')
  const query = usePayments()
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-heading-2 font-semibold text-text-primary">{t('invoices.title')}</h1>
        <p className="mt-1 text-body-md text-text-tertiary">{t('invoices.description')}</p>
      </header>
      {query.isPending ? (
        <div className="flex justify-center py-12">
          <Spin size="lg" />
        </div>
      ) : query.isError ? (
        <SectionError
          title={t('invoices.loadError')}
          retryLabel={t('retry')}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.length ? (
        <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-bg-surface shadow-xs">
          {query.data.map((order) => (
            <PaymentRow key={order.id} order={order} />
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-border-subtle bg-bg-surface px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-border-subtle bg-bg-surface text-icon-md text-brand-600 shadow-xs">
            <IconInvoice aria-hidden />
          </span>
          <div>
            <h2 className="text-heading-4 text-text-primary">{t('invoices.empty')}</h2>
            <p className="mt-1 text-body-sm text-text-tertiary">{t('invoices.emptyDescription')}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function PaymentRow({ order }: { order: PaymentOrder }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const toast = useToast()
  const errorMessage = useApiErrorMessage('plans')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try {
      await saveFile(await getInvoiceUrl(order.id), `SocialOps-${order.code}.pdf`)
    } catch (error) {
      toast.error({ title: errorMessage(error, t('invoices.fileError')) })
    } finally {
      setSaving(false)
    }
  }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      <div className="min-w-0 flex-1 basis-48">
        <Link
          to={generatePath(PLANS_ROUTES.PAYMENT, { orderId: order.id })}
          className="rounded-sm text-label-md text-text-primary outline-none hover:underline focus-visible:focus-ring"
        >
          {t('planName', { name: order.planName })}
        </Link>
        <p className="mt-1 text-body-sm text-text-tertiary">
          {order.code} · {formatDate(order.paidAt ?? order.createdAt, locale)}
          {order.invoiceNumber
            ? ` · ${t('invoices.number', { number: order.invoiceNumber })}`
            : null}
        </p>
      </div>
      <StatusTag tone={PAYMENT_TONE[order.state]}>{t(`invoices.state.${order.state}`)}</StatusTag>
      <p className="text-label-md text-text-primary tabular-nums sm:w-28 sm:text-end">
        {formatVnd(order.amountPaid || order.amount, locale)}
      </p>
      {order.invoiceFile ? (
        <Button
          size="sm"
          icon={<IconDownloadLine aria-hidden />}
          loading={saving}
          aria-label={`${t('invoices.download')}: ${order.code}`}
          onClick={() => void save()}
        >
          {t('invoices.download')}
        </Button>
      ) : null}
    </li>
  )
}
