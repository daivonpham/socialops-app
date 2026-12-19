import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@/shared/i18n'
import { saveLocalFile } from '@/shared/lib/openFile'
import {
  Button,
  IconCheck,
  IconCopy,
  IconDownloadLine,
  IconInfo,
  QrCode,
  useToast,
  type QrCodeHandle,
} from '@/shared/ui'
import type { PaymentOrder } from '../api'
import { bankOf } from '../model/banks'
import { formatVnd } from '../model/payment'

const COPIED_MS = 1500

type Transfer = NonNullable<PaymentOrder['transfer']>

/**
 * The code to pay and the same details to type by hand, laid out like a bank's own transfer card.
 * On a phone the code cannot be scanned by the phone showing it, so it can be saved and opened from
 * the banking app. Once a part was paid the code is gone: it still asks for the whole amount.
 */
export function TransferDetails({ order, transfer }: { order: PaymentOrder; transfer: Transfer }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const partly = order.amountPaid > 0
  const left = order.amount - order.amountPaid

  return (
    <div className={partly ? 'grid gap-4' : 'grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]'}>
      {partly ? null : <QrCard order={order} transfer={transfer} />}
      <div className="grid min-w-0 content-start gap-4">
        <BankHeader transfer={transfer} />
        <dl className="divide-y divide-border-subtle rounded-lg border border-border-subtle px-4">
          <Detail label={t('payment.accountName')} value={transfer.accountName} />
          <Detail
            label={t('payment.accountNumber')}
            value={transfer.accountNumber}
            copy={transfer.accountNumber}
          />
          <Detail
            label={t('payment.amount')}
            value={
              <span className="text-heading-4 text-text-primary">{formatVnd(left, locale)}</span>
            }
            copy={String(left)}
          />
          <Detail
            label={t('payment.note')}
            value={
              <span className="rounded-md bg-brand-50 px-2 py-1 text-label-md text-brand-700">
                {transfer.note}
              </span>
            }
            copy={transfer.note}
          />
        </dl>
        <p className="flex items-start gap-2 text-body-sm text-text-tertiary">
          <IconInfo aria-hidden className="mt-[3px] shrink-0 text-icon-sm" />
          {t('payment.keep', { note: transfer.note })}
        </p>
      </div>
    </div>
  )
}

/** The code alone: the bank and the amount are told beside it. */
function QrCard({ order, transfer }: { order: PaymentOrder; transfer: Transfer }) {
  const { t } = useTranslation('plans')
  const toast = useToast()
  const code = useRef<QrCodeHandle>(null)

  const save = async () => {
    try {
      await saveLocalFile(await code.current!.toFile(`SocialOps-${order.code}.png`))
    } catch {
      toast.error({ title: t('payment.saveError') })
    }
  }

  return (
    <div className="grid content-start justify-items-center gap-3">
      <div className="rounded-xl border border-border-subtle bg-white p-4 shadow-xs">
        <QrCode ref={code} value={transfer.qrCode} size={208} aria-label={t('payment.qr')} />
      </div>
      <Button icon={<IconDownloadLine aria-hidden />} onClick={() => void save()}>
        {t('payment.saveQr')}
      </Button>
      <p className="max-w-60 text-center text-caption text-text-tertiary md:hidden">
        {t('payment.phoneHint')}
      </p>
    </div>
  )
}

function BankHeader({ transfer }: { transfer: Transfer }) {
  const { t, i18n } = useTranslation('plans')
  const bank = bankOf(transfer.bankBin)
  if (!bank && !transfer.bankName) return null
  // The full name is in Vietnamese only; in English the short name reads better.
  const name = bank && resolveLocale(i18n.language) === 'vi-VN' ? bank.fullName : transfer.bankName
  return (
    <div className="flex items-center gap-3">
      {bank ? (
        <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-white p-[6px]">
          <img src={bank.logo} alt="" className="max-h-full max-w-full" />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className="text-caption text-text-tertiary">{t('payment.bank')}</p>
        <p className="text-label-md text-text-primary">{name}</p>
        {bank && name !== transfer.bankName ? (
          <p className="text-caption text-text-tertiary">{transfer.bankName}</p>
        ) : null}
      </div>
    </div>
  )
}

function Detail({ label, value, copy }: { label: string; value: ReactNode; copy?: string }) {
  const { t } = useTranslation('plans')
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const run = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      toast.error({ title: t('payment.copyError') })
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), COPIED_MS)
  }
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 py-2">
      <dt className="shrink-0 text-body-sm text-text-secondary">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 text-label-md text-text-primary tabular-nums">
        <span className="min-w-0 text-end break-words">{value}</span>
        {copy ? (
          <Button
            variant="ghost"
            size="sm"
            icon={
              copied ? (
                <IconCheck aria-hidden className="text-success-700" />
              ) : (
                <IconCopy aria-hidden />
              )
            }
            aria-label={`${t(copied ? 'payment.copied' : 'payment.copy')}: ${label}`}
            onClick={() => void run(copy)}
          />
        ) : null}
      </dd>
    </div>
  )
}
