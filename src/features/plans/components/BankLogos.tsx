import { useTranslation } from 'react-i18next'
import { BANK_LOGOS } from '../model/banks'

/** Bank and wallet logos and how many more, to show that the app of any Vietnamese bank can pay. */
export function BankLogos() {
  const { t } = useTranslation('plans')
  const chip =
    'flex h-8 items-center justify-center rounded-pill border border-border-subtle bg-white px-3'
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label={t('checkout.banks')}>
      {BANK_LOGOS.map((bank) => (
        <li key={bank.name} className={chip}>
          <img
            src={bank.logo}
            alt={bank.name}
            className={bank.square ? 'size-5 rounded-sm' : 'h-4 w-auto max-w-16'}
          />
        </li>
      ))}
      <li className={`${chip} text-label-sm text-text-secondary`}>{t('checkout.moreBanks')}</li>
    </ul>
  )
}
