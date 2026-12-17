import { useTranslation } from 'react-i18next'
import { useActiveWorkspace } from '@/shared/scope'
import { StatusTag, Tooltip } from '@/shared/ui'
import { useWorkspacePlan } from '../api'

/** Marks a channel that is locked because the Workspace is over its plan; nothing otherwise. */
export function PlanLockedTag({ channelId }: { channelId: string }) {
  const { t } = useTranslation('plans')
  const { workspaceId } = useActiveWorkspace()
  const locked = useWorkspacePlan(workspaceId).data?.lockedChannelIds.includes(channelId)
  if (!locked) return null
  return (
    <Tooltip title={t('lockedHint')}>
      <span>
        <StatusTag tone="warning">{t('locked')}</StatusTag>
      </span>
    </Tooltip>
  )
}
