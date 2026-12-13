import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import {
  Button,
  Form,
  IconCheckCircle,
  IconInfo,
  IconSendLine,
  Modal,
  SectionError,
  Spin,
  Switch,
  Tabs,
  useToast,
} from '@/shared/ui'
import { useBrandAiProfile, useUpdateBrandAiProfile } from '../api'
import { AiBadgeIcon } from './AiBadgeIcon'
import { ProfileForm } from './ProfileForm'
import { toProfileInput, type ProfileValues } from './profileValues'

export type AiSettingsTab = 'profile' | 'posting'

/** The chat's posting choices, owned by the chat and changed here. */
export type AiPostingSettings = {
  autoSubmit: boolean
  onAutoSubmitChange: (value: boolean) => void
  /** Why "Send for approval" cannot be on, if it cannot. */
  autoSubmitBlocked?: string | undefined
  /** This person may publish and schedule without approval. */
  canPublishDirect: boolean
}

/** One choice of the posting tab: an icon, words and the control on the right. */
function SettingRow({
  icon,
  label,
  hint,
  control,
  disabled = false,
}: {
  icon: ReactNode
  label: string
  hint?: string | undefined
  control: ReactNode
  disabled?: boolean
}) {
  return (
    <label
      className={
        'flex items-center gap-4 rounded-xl border border-border-subtle bg-bg-surface p-4 ' +
        (disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:border-ai-300')
      }
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ai-50 text-icon-md text-ai-600"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-label-md text-text-primary">{label}</span>
        {hint ? <span className="block text-body-sm text-text-tertiary">{hint}</span> : null}
      </span>
      {control}
    </label>
  )
}

function PostingTab({ settings }: { settings: AiPostingSettings }) {
  const { t } = useTranslation('aiContent')
  const blocked = settings.autoSubmitBlocked
  return (
    <div className="grid gap-3">
      <SettingRow
        icon={<IconSendLine />}
        label={t('settings.autoSubmit')}
        hint={blocked ?? t('settings.autoSubmitHint')}
        disabled={blocked !== undefined}
        control={
          <Switch
            tone="ai"
            checked={settings.autoSubmit && blocked === undefined}
            disabled={blocked !== undefined}
            onChange={settings.onAutoSubmitChange}
            aria-label={t('settings.autoSubmit')}
          />
        }
      />
      <div className="flex items-start gap-3 rounded-xl bg-bg-surface-subtle p-4">
        <IconInfo aria-hidden className="mt-[2px] shrink-0 text-icon-md text-text-tertiary" />
        <div className="grid gap-1">
          <p className="text-label-md text-text-primary">{t('settings.rightsTitle')}</p>
          <p className="text-body-sm text-text-secondary">
            {t(settings.canPublishDirect ? 'settings.rightsDirect' : 'settings.rightsApproval')}
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * The chat's settings behind ⚙: the Brand profile every AI post is written from, and how the AI
 * hands its posts over.
 */
export function AiSettingsModal({
  brandId,
  initialTab = 'profile',
  posting,
  onClose,
}: {
  brandId: string
  initialTab?: AiSettingsTab
  posting: AiPostingSettings
  onClose: () => void
}) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const toast = useToast()
  const [tab, setTab] = useState<AiSettingsTab>(initialTab)
  const profile = useBrandAiProfile(brandId)
  const update = useUpdateBrandAiProfile()
  const [form] = Form.useForm<ProfileValues>()

  const submit = async (values: ProfileValues) => {
    try {
      await update.mutateAsync({ brandId, ...toProfileInput(values) })
    } catch (error) {
      toast.error({ title: errorMessage(error, t('profileForm.saveError')) })
      return
    }
    toast.success({ title: t('profileForm.saved') })
    onClose()
  }

  return (
    <Modal
      open
      title={t('settings.title')}
      headerIcon={
        <span className="flex items-center gap-4">
          <AiBadgeIcon />
          <span aria-hidden className="h-10 w-px bg-border-subtle" />
        </span>
      }
      headerDescription={t('settings.description')}
      headerLayout="horizontal"
      headerIconFramed={false}
      width={960}
      onClose={onClose}
      footer={
        tab === 'profile' && profile.data ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex flex-1 items-center gap-2 text-start text-body-sm text-text-secondary">
              <IconCheckCircle aria-hidden className="shrink-0 text-icon-md text-success-500" />
              {t('profileForm.appliesNext')}
            </p>
            <Button disabled={update.isPending} onClick={onClose}>
              {t('profileForm.cancel')}
            </Button>
            <Button variant="primary" loading={update.isPending} onClick={() => form.submit()}>
              {t('profileForm.save')}
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button onClick={onClose}>{t('settings.close')}</Button>
          </div>
        )
      }
    >
      <div className="grid gap-5">
        <Tabs<AiSettingsTab>
          value={tab}
          onChange={setTab}
          ariaLabel={t('settings.title')}
          variant="line"
          options={[
            { value: 'profile', label: t('settings.tabs.profile') },
            { value: 'posting', label: t('settings.tabs.posting') },
          ]}
        />
        {/* Both tabs share one cell, so the dialog keeps its size and place when the tab changes. */}
        <div className="grid">
          <div
            className={`min-w-0 [grid-area:1/1] ${tab === 'profile' ? '' : 'pointer-events-none opacity-0'}`}
            inert={tab !== 'profile'}
          >
            {profile.isPending ? (
              <div className="flex justify-center py-10">
                <Spin size="lg" />
              </div>
            ) : profile.isError ? (
              <SectionError
                title={t('profileForm.loadError')}
                retryLabel={t('profileForm.retry')}
                onRetry={() => void profile.refetch()}
              />
            ) : (
              <ProfileForm
                form={form}
                profile={profile.data}
                onFinish={(values) => void submit(values)}
              />
            )}
          </div>
          <div
            className={`min-w-0 self-start [grid-area:1/1] ${tab === 'posting' ? '' : 'pointer-events-none opacity-0'}`}
            inert={tab !== 'posting'}
          >
            <PostingTab settings={posting} />
          </div>
        </div>
      </div>
    </Modal>
  )
}
