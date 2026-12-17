import { useTranslation } from 'react-i18next'
import { IconInvoice } from '@/shared/ui'

/** Paid plans are arranged by hand for now, so there are no invoices to list yet. */
export default function InvoicesPage() {
  const { t } = useTranslation('plans')
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-heading-2 font-semibold text-text-primary">{t('invoices.title')}</h1>
        <p className="mt-1 text-body-md text-text-tertiary">{t('invoices.description')}</p>
      </header>
      <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-border-subtle bg-bg-surface px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl border border-border-subtle bg-bg-surface text-icon-md text-brand-600 shadow-xs">
          <IconInvoice aria-hidden />
        </span>
        <div>
          <h2 className="text-heading-4 text-text-primary">{t('invoices.empty')}</h2>
          <p className="mt-1 text-body-sm text-text-tertiary">{t('invoices.emptyDescription')}</p>
        </div>
      </div>
    </div>
  )
}
