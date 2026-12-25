import { useTranslation } from 'react-i18next'
import { Button, IconDelete, InstagramLogo, IconOpen, Modal } from '@/shared/ui'

/**
 * Meta gives SocialOps no permission to delete Instagram posts, so Delete explains how to do it
 * in Instagram and opens the post there. From the calendar it can also take the post off SocialOps.
 */
export function InstagramDeleteNotice({
  open,
  accountName,
  postUrl,
  removing = false,
  onRemove,
  onClose,
}: {
  open: boolean
  accountName?: string
  /** Missing when Instagram did not give the link of the post. */
  postUrl?: string | null
  removing?: boolean
  /** Takes the post off the calendar; missing where the post has no place in it. */
  onRemove?: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('planning')
  return (
    <Modal
      open={open}
      title={t('instagramDelete.title')}
      headerIcon={<InstagramLogo aria-hidden />}
      onClose={() => {
        if (!removing) onClose()
      }}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {onRemove ? (
            <Button
              variant="destructive"
              icon={<IconDelete aria-hidden />}
              loading={removing}
              onClick={onRemove}
            >
              {t('instagramDelete.remove')}
            </Button>
          ) : (
            <Button onClick={onClose}>{t('common.close')}</Button>
          )}
          <Button
            variant="primary"
            icon={<IconOpen aria-hidden />}
            disabled={removing}
            onClick={() => {
              window.open(postUrl || 'https://www.instagram.com/', '_blank', 'noopener,noreferrer')
              // Stays open to take the post off the calendar on the way back.
              if (!onRemove) onClose()
            }}
          >
            {t('instagramDelete.open')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 text-body-sm text-text-secondary">
        <p>{t('instagramDelete.description')}</p>
        <ol className="grid list-decimal gap-1 ps-5 text-text-primary">
          <li>
            {accountName
              ? t('instagramDelete.stepOpen', { name: accountName })
              : t('instagramDelete.stepOpenAny')}
          </li>
          <li>{t('instagramDelete.stepDelete')}</li>
        </ol>
        <p>{t(onRemove ? 'instagramDelete.afterRemovable' : 'instagramDelete.after')}</p>
        {onRemove ? <p>{t('instagramDelete.removeHint')}</p> : null}
      </div>
    </Modal>
  )
}
