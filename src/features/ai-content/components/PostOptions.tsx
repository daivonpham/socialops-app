import { useEffect, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { TIKTOK_PRIVACY_LEVELS, useTikTokCreatorInfos } from '@/features/tiktok'
import { Checkbox, DatePicker, IconInfo, Select, Spin, Switch } from '@/shared/ui'
import type {
  AiGeneration,
  AiPostFormat,
  AiPostIntent,
  AiTikTokChoices,
  AiTikTokPrivacyLevel,
} from '../api'

/** What the person chose on a card before the one tap: how, when, and TikTok's own choices. */
export type PostPlan = {
  /** Post now, at `time`, or save as a draft to finish on the post screen. */
  when: 'now' | 'schedule' | 'draft'
  /** `YYYY-MM-DDTHH:mm` local time, as the date picker gives it. */
  time: string
  tiktok: Omit<AiTikTokChoices, 'privacyLevel'> & { privacyLevel: AiTikTokPrivacyLevel | '' }
}

const pad = (value: number) => String(value).padStart(2, '0')

/** An ISO time as the date picker reads it, in the person's own time zone. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const ahead = (time: string) => Boolean(time) && new Date(time).getTime() > Date.now()

/**
 * A card starts on the time the request named, when it is still ahead. TikTok's choices start
 * empty and unticked: TikTok forbids choosing for the person.
 */
export function initialPlan(turn: AiGeneration): PostPlan {
  const time = turn.publishAt ? toLocalInput(turn.publishAt) : ''
  return {
    when: ahead(time) ? 'schedule' : 'now',
    time: ahead(time) ? time : '',
    tiktok: {
      privacyLevel: '',
      allowComment: false,
      allowDuet: false,
      allowStitch: false,
      commercialContent: false,
      brandOrganic: false,
      brandContent: false,
    },
  }
}

/**
 * A card's choices with the time it started from. When the AI moves the post to another time, the
 * card follows it and keeps the rest of what the person chose.
 */
export type KeptPlan = { from: string | null; plan: PostPlan }

export const keepPlan = (turn: AiGeneration, plan: PostPlan): KeptPlan => ({
  from: turn.publishAt ?? null,
  plan,
})

export function currentPlan(turn: AiGeneration, kept: KeptPlan | undefined): PostPlan {
  if (!kept) return initialPlan(turn)
  if (kept.from === (turn.publishAt ?? null)) return kept.plan
  const { when, time } = initialPlan(turn)
  return { ...kept.plan, when, time }
}

/** Publishing or scheduling straight away needs the right to; otherwise it goes for approval. */
export function intentOf(plan: PostPlan, canPublishDirect: boolean): AiPostIntent {
  if (plan.when === 'draft') return 'draft'
  if (canPublishDirect) return plan.when === 'schedule' ? 'schedule' : 'publish_now'
  return plan.when === 'schedule' ? 'approval_schedule' : 'approval_publish_now'
}

export const INTENT_LABEL_KEY = {
  draft: 'post.saveDraft',
  publish_now: 'post.publishNow',
  schedule: 'post.schedule',
  approval_publish_now: 'post.submitNow',
  approval_schedule: 'post.submitSchedule',
} as const satisfies Record<AiPostIntent, string>

/** What each way of posting does, under its name in the menu of the post button. */
export const INTENT_HINT_KEY = {
  draft: 'post.hints.draft',
  publish_now: 'post.hints.publishNow',
  schedule: 'post.hints.schedule',
  approval_publish_now: 'post.hints.submitNow',
  approval_schedule: 'post.hints.submitSchedule',
} as const satisfies Record<AiPostIntent, string>

/** The ways a card can post, in the order the menu shows them, as on the post screen. */
export const POST_WAYS = ['draft', 'schedule', 'now'] as const satisfies PostPlan['when'][]

export const isTikTok = (turn: AiGeneration) => turn.platform === 'tiktok'

/** What still stops the tap, as an i18n key of `aiContent`; null when it can go. */
export function planProblem(
  plan: PostPlan,
  turn: AiGeneration,
):
  | null
  | 'post.needTime'
  | 'post.needPrivacy'
  | 'post.needCommercialKind'
  | 'post.brandedNotPrivate' {
  // A draft is finished on the post screen, which asks for what is missing then.
  if (plan.when === 'draft') return null
  if (plan.when === 'schedule' && !ahead(plan.time)) return 'post.needTime'
  if (!isTikTok(turn)) return null
  const { tiktok } = plan
  if (!tiktok.privacyLevel) return 'post.needPrivacy'
  if (tiktok.commercialContent && !tiktok.brandOrganic && !tiktok.brandContent)
    return 'post.needCommercialKind'
  if (tiktok.brandContent && tiktok.privacyLevel === 'SELF_ONLY') return 'post.brandedNotPrivate'
  return null
}

/** What the tap sends besides the intent. */
export function postExtras(
  plan: PostPlan,
  turn: AiGeneration,
): { scheduledAt?: string; tiktok?: AiTikTokChoices } {
  return {
    ...(plan.when === 'schedule' && plan.time
      ? { scheduledAt: new Date(plan.time).toISOString() }
      : {}),
    ...(isTikTok(turn) && plan.tiktok.privacyLevel
      ? { tiktok: { ...plan.tiktok, privacyLevel: plan.tiktok.privacyLevel } }
      : {}),
  }
}

/** The kind of post and what it holds, as the card's label says it: "TikTok photo post · 4 photos". */
export function useFormatLabel() {
  const { t } = useTranslation('aiContent')
  return (format: AiPostFormat | null | undefined, turn: AiGeneration) => {
    const files = turn.suggestion?.images ?? []
    const videos = files.filter((file) => file.type === 'video').length
    const kind = format ? t(`formats.${format}`) : null
    const holds = videos
      ? t('formats.videos', { count: videos })
      : files.length
        ? t('formats.images', { count: files.length })
        : null
    return [kind, holds].filter(Boolean).join(' · ')
  }
}

/**
 * The time of a scheduled post, and for TikTok the choices TikTok has the person make, built to its
 * Content Sharing Guidelines: who can see it has no default, interactions start unticked and lock
 * when an account turned them off, and the music terms sit right above the button that posts.
 */
export function PostOptions({
  brandId,
  turn,
  plan,
  onChange,
  disabled,
  onBlockedChange,
}: {
  brandId: string
  turn: AiGeneration
  plan: PostPlan
  onChange: (plan: PostPlan) => void
  disabled: boolean
  /** TikTok cannot take the post now: an account's details are loading or could not be read. */
  onBlockedChange?: (blocked: boolean) => void
}) {
  const { t } = useTranslation('aiContent')
  const tiktok = isTikTok(turn)
  const scheduling = plan.when === 'schedule'
  // Posting now on Facebook asks nothing more: the button says it all.
  if (!scheduling && !tiktok) return null
  return (
    <div className="grid gap-3 rounded-lg border border-border-subtle p-3">
      {scheduling ? (
        <div className="grid gap-1">
          <span className="text-label-sm text-text-secondary">{t('post.when')}</span>
          <div className="w-[220px] max-w-full">
            <DatePicker
              showTime
              futureOnly
              value={plan.time}
              disabled={disabled}
              placeholder={t('post.pickTime')}
              aria-label={t('post.pickTime')}
              className="w-full"
              onChange={(time) => onChange({ ...plan, time })}
            />
          </div>
        </div>
      ) : null}
      {tiktok ? (
        <TikTokChoices
          brandId={brandId}
          accountIds={turn.socialAccountIds}
          plan={plan}
          onChange={onChange}
          disabled={disabled}
          aiMade={turn.imageAction === 'generate'}
          photo={turn.format === 'tiktok_photo'}
          divided={scheduling}
          onBlockedChange={onBlockedChange}
        />
      ) : null}
    </div>
  )
}

function TikTokChoices({
  brandId,
  accountIds,
  plan,
  onChange,
  disabled,
  aiMade,
  photo,
  divided,
  onBlockedChange,
}: {
  brandId: string
  accountIds: string[]
  plan: PostPlan
  onChange: (plan: PostPlan) => void
  disabled: boolean
  aiMade: boolean
  photo: boolean
  /** Set apart from the time picked above it. */
  divided: boolean
  onBlockedChange?: (blocked: boolean) => void
}) {
  const { t } = useTranslation('aiContent')
  const infos = useTikTokCreatorInfos(brandId, accountIds)
  const loaded = infos.flatMap((query) => (query.data ? [query.data] : []))
  const loading = infos.some((query) => query.isPending)
  const failed = infos.some((query) => query.isError)
  const choices = plan.tiktok
  const set = (patch: Partial<PostPlan['tiktok']>) =>
    onChange({ ...plan, tiktok: { ...choices, ...patch } })
  // Only what every account allows can be offered.
  const privacyOptions = TIKTOK_PRIVACY_LEVELS.filter(
    (level) =>
      loaded.length > 0 && loaded.every((info) => info.privacyLevelOptions.includes(level)),
  )
  const locked = {
    allowComment: loaded.some((info) => info.commentDisabled),
    allowDuet: loaded.some((info) => info.duetDisabled),
    allowStitch: loaded.some((info) => info.stitchDisabled),
  }
  const blocked = loading || failed
  useEffect(() => onBlockedChange?.(blocked), [blocked, onBlockedChange])

  return (
    <div className={`grid gap-3 ${divided ? 'border-t border-border-subtle pt-3' : ''}`}>
      <div className="grid gap-1">
        <span className="text-label-sm text-text-secondary">{t('post.privacy')}</span>
        {loading && !loaded.length ? (
          <Spin size="sm" indicator="ring" />
        ) : (
          <Select
            value={choices.privacyLevel || undefined}
            placeholder={t('post.privacyPlaceholder')}
            disabled={disabled || !privacyOptions.length}
            showSearch={false}
            aria-label={t('post.privacy')}
            onChange={(event) => set({ privacyLevel: event.target.value as AiTikTokPrivacyLevel })}
            options={privacyOptions.map((level) => ({
              value: level,
              label: t(`post.privacyLevels.${level}`),
              disabled: level === 'SELF_ONLY' && choices.brandContent,
            }))}
          />
        )}
        {failed ? (
          <span className="text-caption text-error-700">{t('post.tiktokUnavailable')}</span>
        ) : loaded.some((info) => info.publicPostingPending) ? (
          <span className="text-caption text-text-tertiary">{t('post.publicPending')}</span>
        ) : null}
      </div>
      <div className="grid gap-1">
        <span className="text-label-sm text-text-secondary">{t('post.interactions')}</span>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {(photo
            ? (['allowComment'] as const)
            : (['allowComment', 'allowDuet', 'allowStitch'] as const)
          ).map((key) => (
            <Checkbox
              key={key}
              checked={choices[key] && !locked[key]}
              disabled={disabled || locked[key]}
              onChange={(event) => set({ [key]: event.target.checked })}
            >
              {t(`post.${key}`)}
            </Checkbox>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="text-label-sm text-text-secondary">{t('post.commercial')}</span>
          <Switch
            checked={choices.commercialContent}
            disabled={disabled}
            aria-label={t('post.commercial')}
            onChange={(commercialContent) =>
              set(
                commercialContent
                  ? { commercialContent }
                  : { commercialContent, brandOrganic: false, brandContent: false },
              )
            }
          />
        </label>
        {choices.commercialContent ? (
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Checkbox
              checked={choices.brandOrganic}
              disabled={disabled}
              onChange={(event) => set({ brandOrganic: event.target.checked })}
            >
              {t('post.yourBrand')}
            </Checkbox>
            <Checkbox
              checked={choices.brandContent}
              disabled={disabled}
              onChange={(event) =>
                // Branded content cannot be private: "only me" is left for the person to change.
                set(
                  event.target.checked && choices.privacyLevel === 'SELF_ONLY'
                    ? { brandContent: true, privacyLevel: '' }
                    : { brandContent: event.target.checked },
                )
              }
            >
              {t('post.brandedContent')}
            </Checkbox>
          </div>
        ) : null}
      </div>
      <p className="flex items-start gap-2 text-caption text-text-tertiary">
        <IconInfo aria-hidden className="mt-[2px] shrink-0" />
        <span>
          {aiMade ? `${t('post.aiLabel')} ` : ''}
          <TikTokConsent branded={choices.brandContent} />
        </span>
      </p>
    </div>
  )
}

const MUSIC_USAGE_URL = 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en'
const BRANDED_CONTENT_URL = 'https://www.tiktok.com/legal/page/global/bc-policy/en'

/** TikTok wants its terms right before the action that sends the post. */
function TikTokConsent({ branded }: { branded: boolean }) {
  const { t } = useTranslation('aiContent')
  return (
    <Trans
      t={t}
      i18nKey={branded ? 'post.consentBranded' : 'post.consentMusic'}
      components={{
        music: <TermsLink href={MUSIC_USAGE_URL} />,
        branded: <TermsLink href={BRANDED_CONTENT_URL} />,
      }}
    />
  )
}

function TermsLink({ href, children }: { href: string; children?: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-link hover:text-link-hover"
    >
      {children}
    </a>
  )
}
