import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { useActiveBrand } from '@/shared/scope'
import { Alert, Button, Modal } from '@/shared/ui'
import { useCropPlanningMedia, type InstagramCropRatio } from '../../api'
import type { ComposerMedia } from '../../model'

const RATIOS: Array<{ value: InstagramCropRatio; className: string }> = [
  { value: '4:5', className: 'aspect-[4/5]' },
  { value: '1:1', className: 'aspect-square' },
  { value: '1.91:1', className: 'aspect-[1.91/1]' },
]

/** Cuts a picture around its middle to a shape Instagram takes; the original file stays. */
export function InstagramCropModal({
  item,
  onClose,
  onCropped,
}: {
  item: ComposerMedia
  onClose: () => void
  onCropped: (media: ComposerMedia) => void
}) {
  const { t } = useTranslation('planning')
  const errorMessage = useApiErrorMessage('planning')
  const { brandId } = useActiveBrand()
  const crop = useCropPlanningMedia()
  const [ratio, setRatio] = useState<InstagramCropRatio>('4:5')

  const save = () => {
    if (!brandId) return
    crop.mutate({ brandId, mediaId: item.id, ratio }, { onSuccess: (media) => onCropped(media) })
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!crop.isPending) onClose()
      }}
      title={t('composer.instagram.crop.title')}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={crop.isPending} onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" loading={crop.isPending} onClick={save}>
            {t('composer.instagram.crop.save')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <p className="text-body-sm text-text-secondary">
          {t('composer.instagram.crop.description')}
        </p>
        <div
          role="radiogroup"
          aria-label={t('composer.instagram.crop.title')}
          className="grid grid-cols-3 gap-3"
        >
          {RATIOS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={ratio === option.value}
              disabled={crop.isPending}
              onClick={() => setRatio(option.value)}
              className={`grid grid-rows-[1fr_auto] gap-2 rounded-xl border p-3 focus-visible:focus-ring ${ratio === option.value ? 'border-action-primary ring-2 ring-brand-100' : 'border-border-subtle hover:border-border-strong'}`}
            >
              <span className="flex items-center justify-center">
                {/* The middle of the picture, as the cut keeps it. */}
                <img
                  src={item.url}
                  alt=""
                  className={`w-full rounded-md object-cover ${option.className}`}
                />
              </span>
              <span className="text-center text-label-sm text-text-primary">{option.value}</span>
            </button>
          ))}
        </div>
        {crop.isError ? (
          <Alert
            variant="soft"
            tone="error"
            title={errorMessage(crop.error, t('composer.instagram.crop.error'))}
          />
        ) : null}
      </div>
    </Modal>
  )
}
