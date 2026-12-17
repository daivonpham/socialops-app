import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useActiveWorkspace } from '@/shared/scope'
import { useApiErrorMessage } from '@/shared/hooks'
import { Alert, ConfirmDialog, Input, useToast } from '@/shared/ui'
import { useDeleteWorkspace, useWorkspaces, WORKSPACE_QUERY_KEYS, type WorkspaceDto } from '../api'
import { useEnterWorkspace } from '../model/use-enter-workspace'

/** Deletes a Workspace once its name is typed; leaving the open one enters the next. */
export function DeleteWorkspaceDialog({
  workspace,
  onClose,
}: {
  workspace: WorkspaceDto
  onClose: () => void
}) {
  const { t } = useTranslation('workspaces')
  const errorMessage = useApiErrorMessage('workspaces')
  const queryClient = useQueryClient()
  const toast = useToast()
  const { workspaceId, setWorkspace } = useActiveWorkspace()
  const enterWorkspace = useEnterWorkspace()
  const workspaces = useWorkspaces()
  const remove = useDeleteWorkspace()
  const [typedName, setTypedName] = useState('')

  const confirm = async () => {
    try {
      await remove.mutateAsync(workspace.id)
    } catch (error) {
      toast.error({ title: errorMessage(error, t('toast.deleteError')) })
      return
    }
    const next = workspaces.data?.find((item) => item.id !== workspace.id)
    await queryClient.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEYS.list() })
    if (workspaceId === workspace.id) {
      if (next) await enterWorkspace(next.id).catch(() => setWorkspace(next.id))
      else setWorkspace(null)
    }
    toast.success({ title: t('toast.deleteSuccess') })
    onClose()
  }

  return (
    <ConfirmDialog
      open
      title={t('deleteModal.title')}
      description={t('deleteModal.description', { name: workspace.name })}
      confirmLabel={t('deleteModal.confirm')}
      cancelLabel={t('deleteModal.cancel')}
      loading={remove.isPending}
      confirmDisabled={typedName !== workspace.name}
      onConfirm={() => void confirm()}
      onClose={onClose}
    >
      <Input
        value={typedName}
        label={t('deleteModal.confirmationLabel', { name: workspace.name })}
        placeholder={workspace.name}
        autoComplete="off"
        disabled={remove.isPending}
        onChange={(event) => setTypedName(event.target.value)}
      />
      {remove.isError ? (
        <Alert
          variant="soft"
          tone="error"
          title={errorMessage(remove.error, t('deleteModal.error'))}
        />
      ) : null}
    </ConfirmDialog>
  )
}
