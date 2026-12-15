import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { Button, ConfirmDialog, IconRefresh, IconSparkles, useToast } from '@/shared/ui'
import { useResetAiHabits } from '../api'

/**
 * The one control over what the AI learns of the person on its own: it is never shown, only
 * forgotten. Learning starts again from what they do next.
 */
export function AiHabitsReset({ brandId }: { brandId: string }) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const toast = useToast()
  const reset = useResetAiHabits()
  const [confirming, setConfirming] = useState(false)

  return (
    <section className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-border-subtle bg-bg-surface p-4">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ai-50 text-icon-md text-ai-500"
      >
        <IconSparkles />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-heading-3 text-text-primary">{t('habits.title')}</h3>
        <p className="mt-1 text-body-sm text-text-secondary">{t('habits.description')}</p>
      </div>
      <Button icon={<IconRefresh />} onClick={() => setConfirming(true)}>
        {t('habits.reset')}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t('habits.confirmTitle')}
        description={t('habits.confirmDescription')}
        confirmLabel={t('habits.confirm')}
        cancelLabel={t('habits.cancel')}
        loading={reset.isPending}
        onConfirm={() =>
          reset.mutate(brandId, {
            onSuccess: () => {
              setConfirming(false)
              toast.success({ title: t('habits.done') })
            },
            onError: (error) => toast.error({ title: errorMessage(error, t('habits.error')) }),
          })
        }
        onClose={() => setConfirming(false)}
      />
    </section>
  )
}
