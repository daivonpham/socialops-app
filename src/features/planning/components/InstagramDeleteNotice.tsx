import { useTranslation } from 'react-i18next'
import { Button, InstagramLogo, IconOpen, Modal } from '@/shared/ui'

/**
 * Meta gives SocialOps no permission to delete Instagram posts, so Delete explains how to do it
 * in Instagram and opens the post there.
 */
export function InstagramDeleteNotice({
  open,
  accountName,
  postUrl,
  onClose,
}: {
  open: boolean
  accountName?: string
  /** Missing when Instagram did not give the link of the post. */
  postUrl?: string | null
  onClose: () => void
}) {
  const { t } = useTranslation('planning')
  return (
    <Modal
      open={open}
      title={t('instagramDelete.title')}
      headerIcon={<InstagramLogo aria-hidden />}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>{t('common.close')}</Button>
          <Button
            variant="primary"
            icon={<IconOpen aria-hidden />}
            onClick={() => {
              window.open(postUrl || 'https://www.instagram.com/', '_blank', 'noopener,noreferrer')
              onClose()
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
        <p>{t('instagramDelete.after')}</p>
      </div>
    </Modal>
  )
}
