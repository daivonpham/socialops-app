import type { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { useInstagramPublishingLimits } from '@/features/instagram'
import { SocialAccountLabel } from '@/features/social-accounts'
import { useActiveBrand } from '@/shared/scope'
import { Checkbox, IconInfo } from '@/shared/ui'
import type { PlanningAccount, PlanningComposerDraft } from '../../model'

const isOn = (value: boolean | string | undefined) => value === true || value === 'true'

/** Instagram's own options: posts left today, a Reel on the feed and the AI label. */
export function InstagramPostSettings({
  draft,
  setDraft,
  accounts,
  disabled,
  aiMade,
}: {
  draft: PlanningComposerDraft
  setDraft: Dispatch<SetStateAction<PlanningComposerDraft>>
  accounts: PlanningAccount[]
  disabled: boolean
  /** A file was made with AI: the label is on and cannot be taken off. */
  aiMade: boolean
}) {
  const { t } = useTranslation('planning')
  const { brandId } = useActiveBrand()
  const limits = useInstagramPublishingLimits(brandId, !disabled && accounts.length > 0)
  const settings = draft.platformSettings
  const set = (change: Record<string, boolean>) =>
    setDraft((current) => ({
      ...current,
      platformSettings: { ...current.platformSettings, ...change },
    }))

  return (
    <div className="grid gap-4">
      {disabled ? null : accounts.length ? (
        <ul className="grid gap-2">
          {accounts.map((account) => {
            const limit = limits.data?.find((item) => item.accountId === account.id)
            const known = limit && limit.used !== null && limit.total !== null
            const full = known && limit.used! >= limit.total!
            return (
              <li
                key={account.id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-2"
              >
                <SocialAccountLabel name={account.name} avatarUrl={account.avatarUrl} />
                <span
                  className={`text-caption tabular-nums ${full ? 'text-warning-700' : 'text-text-tertiary'}`}
                >
                  {limits.isPending
                    ? t('composer.instagram.limitLoading')
                    : known
                      ? t(full ? 'composer.instagram.limitReached' : 'composer.instagram.limit', {
                          used: limit.used ?? 0,
                          total: limit.total ?? 0,
                        })
                      : t('composer.instagram.limitUnknown')}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('composer.instagram.chooseAccount')}</p>
      )}

      {draft.postType === 'instagram_reel' ? (
        <Option
          checked={settings.shareToFeed === undefined || isOn(settings.shareToFeed)}
          disabled={disabled}
          label={t('composer.instagram.shareToFeed')}
          hint={t('composer.instagram.shareToFeedHint')}
          onChange={(shareToFeed) => set({ shareToFeed })}
        />
      ) : null}
      <Option
        checked={aiMade || isOn(settings.aiGenerated)}
        disabled={disabled || aiMade}
        label={t('composer.instagram.aiGenerated')}
        hint={t(aiMade ? 'composer.instagram.aiMadeHint' : 'composer.instagram.aiGeneratedHint')}
        onChange={(aiGenerated) => set({ aiGenerated })}
      />

      <span className="flex items-start gap-2 rounded-lg bg-bg-surface-subtle px-4 py-3 text-caption text-text-secondary">
        <IconInfo aria-hidden className="mt-[2px] shrink-0 text-text-tertiary" />
        {t('composer.instagram.processing')}
      </span>
    </div>
  )
}

function Option({
  checked,
  disabled,
  label,
  hint,
  onChange,
}: {
  checked: boolean
  disabled: boolean
  label: string
  hint: string
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      className={`flex items-start gap-3 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="grid gap-[2px]">
        <span className="text-body-sm text-text-primary">{label}</span>
        <span className="text-caption text-text-tertiary">{hint}</span>
      </span>
    </label>
  )
}
