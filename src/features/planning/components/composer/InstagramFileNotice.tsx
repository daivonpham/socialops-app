import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CodedError } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { Button, IconWarning } from '@/shared/ui'
import type { InstagramPostProblem, InstagramPostWarning } from '../../api'
import { describeInstagramProblem, type ComposerMedia } from '../../model'
import { InstagramCropModal } from './InstagramCropModal'

/** Under a file: why Instagram will not take it, or what it will change, and a cut that fixes it. */
export function InstagramFileNotice({
  item,
  problem,
  warnings = [],
  onCropped,
}: {
  item: ComposerMedia
  problem?: InstagramPostProblem
  warnings?: InstagramPostWarning['code'][]
  onCropped: (media: ComposerMedia) => void
}) {
  const { t } = useTranslation('planning')
  const errorMessage = useApiErrorMessage('planning')
  const [cropping, setCropping] = useState(false)
  const numbers = problem ? describeInstagramProblem(problem) : null
  const croppable = problem?.code === 'INSTAGRAM_ASPECT_RATIO' && item.type === 'image'

  return (
    <div className="grid gap-2 text-caption">
      {problem ? (
        <div role="alert" className="grid gap-1 text-error-700">
          <span className="flex items-start gap-2">
            <IconWarning aria-hidden className="mt-[2px] shrink-0" />
            {errorMessage(new CodedError(problem.code))}
          </span>
          {numbers ? (
            <span className="tabular-nums">{t('composer.instagram.numbers', numbers)}</span>
          ) : null}
        </div>
      ) : null}
      {warnings.map((code) => (
        <span key={code} role="status" className="flex items-start gap-2 text-warning-700">
          <IconWarning aria-hidden className="mt-[2px] shrink-0" />
          {t(`composer.instagram.warning.${code}`)}
        </span>
      ))}
      {croppable ? (
        // The cut is made from the stored file, so it waits for the upload.
        <Button
          size="sm"
          className="justify-self-start"
          disabled={Boolean(item.file)}
          onClick={() => setCropping(true)}
        >
          {t('composer.instagram.crop.open')}
        </Button>
      ) : null}
      {cropping ? (
        <InstagramCropModal
          item={item}
          onClose={() => setCropping(false)}
          onCropped={(media) => {
            setCropping(false)
            onCropped(media)
          }}
        />
      ) : null}
    </div>
  )
}
