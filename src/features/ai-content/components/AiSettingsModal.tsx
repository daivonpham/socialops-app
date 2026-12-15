import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { Button, Form, IconCheckCircle, Modal, SectionError, Spin, useToast } from '@/shared/ui'
import { useBrandAiProfile, useUpdateBrandAiProfile } from '../api'
import { AiBadgeIcon } from './AiBadgeIcon'
import { AiHabitsReset } from './AiHabitsReset'
import { ProfileForm } from './ProfileForm'
import { toProfileInput, type ProfileValues } from './profileValues'

/** The chat's settings behind ⚙: the Brand profile every AI post is written from. */
export function AiSettingsModal({ brandId, onClose }: { brandId: string; onClose: () => void }) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const toast = useToast()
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
        profile.data ? (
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
        <>
          <ProfileForm
            form={form}
            profile={profile.data}
            onFinish={(values) => void submit(values)}
          />
          <AiHabitsReset brandId={brandId} />
        </>
      )}
    </Modal>
  )
}
