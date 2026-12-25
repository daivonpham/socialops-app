import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PlanUsageLine, usePlanRoom } from '@/features/plans'
import { useApiErrorMessage } from '@/shared/hooks'
import {
  Alert,
  Avatar,
  Button,
  Checkbox,
  InstagramLogo,
  Modal,
  Spin,
  StatusTag,
  useToast,
  type StatusTone,
} from '@/shared/ui'
import {
  useInstagramOptions,
  useSelectInstagramAccounts,
  type InstagramAccountOptionDto,
  type InstagramOptionState,
} from '../api'

const STATE_TONE: Record<InstagramOptionState, StatusTone> = {
  available: 'success',
  view_only: 'warning',
  connected: 'success',
  scope_missing: 'error',
  not_professional: 'error',
}

const isSelectable = (option: InstagramAccountOptionDto) =>
  option.state === 'available' || option.state === 'view_only'

/**
 * The accounts a finished login reaches: which can be connected, which only for figures, and why
 * the others cannot, with what to do about it.
 */
export function InstagramAccountSelectModal({
  brandId,
  connectionId,
  loggingIn,
  onLoginAgain,
  onClose,
}: {
  brandId: string
  connectionId: string | null
  loggingIn: boolean
  onLoginAgain: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const toast = useToast()
  const options = useInstagramOptions(connectionId ? brandId : null, connectionId)
  const select = useSelectInstagramAccounts(brandId)
  const [selected, setSelected] = useState<string[]>([])
  const room = usePlanRoom('channels')
  const noMore = room !== null && selected.length >= room
  const rows = options.data ?? []
  const blocked = rows.some((option) => !isSelectable(option) && option.state !== 'connected')

  useEffect(() => setSelected([]), [connectionId])

  const connect = () =>
    select.mutate(
      { connectionId: connectionId!, accountIds: selected },
      {
        onSuccess: () => {
          toast.success({ title: t('oauth.connected') })
          onClose()
        },
        onError: (error) => toast.error({ title: errorMessage(error, t('oauth.selectError')) }),
      },
    )

  return (
    <Modal
      open={connectionId !== null}
      title={
        <div className="flex items-center gap-4 pe-8">
          <InstagramLogo aria-hidden className="size-12 shrink-0" />
          <span className="min-w-0">
            <span className="block text-heading-2 text-text-primary">{t('oauth.selectTitle')}</span>
            <span className="mt-1 block text-body-sm font-normal text-text-secondary">
              {t('oauth.selectDescription')}
            </span>
          </span>
        </div>
      }
      width={560}
      onClose={onClose}
      footer={
        rows.some(isSelectable) ? (
          <div className="flex justify-end gap-3">
            <Button onClick={onClose}>{t('common.cancel')}</Button>
            <Button
              variant="primary"
              loading={select.isPending}
              disabled={selected.length === 0}
              onClick={connect}
            >
              {t('oauth.connectSelected')}
            </Button>
          </div>
        ) : null
      }
    >
      {options.isPending ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 py-10 text-body-sm text-text-secondary"
        >
          <Spin size="lg" />
          {t('oauth.loadingAccounts')}
        </div>
      ) : options.isError ? (
        <Alert
          variant="soft"
          tone="error"
          title={errorMessage(options.error, t('oauth.loadError'))}
          action={
            <Button size="sm" onClick={() => void options.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {rows.length ? (
            <>
              <PlanUsageLine item="channels" />
              <div className="app-scrollbar grid max-h-80 gap-2 overflow-y-auto">
                {rows.map((option) => (
                  <OptionRow
                    key={option.accountId}
                    option={option}
                    checked={selected.includes(option.accountId)}
                    full={noMore}
                    onChange={(checked) =>
                      setSelected((current) =>
                        checked
                          ? [...current, option.accountId]
                          : current.filter((id) => id !== option.accountId),
                      )
                    }
                  />
                ))}
              </div>
            </>
          ) : (
            <Alert variant="soft" tone="warning" title={t('oauth.noAccounts')} />
          )}
          {blocked || !rows.length ? (
            <section className="grid gap-3 rounded-lg bg-bg-surface-subtle p-4 text-body-sm text-text-secondary">
              <h3 className="text-label-md text-text-primary">{t('oauth.guideTitle')}</h3>
              <ol className="grid list-decimal gap-1 ps-5">
                <li>{t('oauth.guideProfessional')}</li>
                <li>{t('oauth.guidePortfolio')}</li>
                <li>{t('oauth.guideAgain')}</li>
              </ol>
              <Button size="sm" className="w-fit" loading={loggingIn} onClick={onLoginAgain}>
                {t('oauth.loginAgain')}
              </Button>
            </section>
          ) : null}
        </div>
      )}
    </Modal>
  )
}

function OptionRow({
  option,
  checked,
  full,
  onChange,
}: {
  option: InstagramAccountOptionDto
  checked: boolean
  /** No room left in the plan for another account. */
  full: boolean
  onChange: (checked: boolean) => void
}) {
  const { t } = useTranslation('instagram')
  const selectable = isSelectable(option)
  const name = `@${option.username}`
  const hint = t(`oauth.stateHints.${option.state}`)
  return (
    <label
      className={`flex items-start gap-3 rounded-lg border border-border-subtle px-4 py-3 ${selectable ? 'cursor-pointer hover:bg-bg-surface-muted' : 'cursor-default bg-bg-surface-subtle'}`}
    >
      <Checkbox
        checked={checked || option.state === 'connected'}
        disabled={!selectable || (full && !checked)}
        onChange={({ target }) => onChange(target.checked)}
      />
      <Avatar name={name} src={option.avatarUrl} size="md" />
      <span className="grid min-w-0 flex-1 gap-1">
        <strong className="truncate text-label-md text-text-primary">{name}</strong>
        {option.name ? (
          <span className="truncate text-caption text-text-tertiary">{option.name}</span>
        ) : null}
        {hint ? <span className="text-caption text-text-secondary">{hint}</span> : null}
      </span>
      {option.state === 'available' ? null : (
        <StatusTag tone={STATE_TONE[option.state]}>{t(`oauth.states.${option.state}`)}</StatusTag>
      )}
    </label>
  )
}
