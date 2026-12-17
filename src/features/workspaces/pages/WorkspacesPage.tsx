import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { PlanUsageLine } from '@/features/plans'
import { useActiveWorkspace } from '@/shared/scope'
import {
  Button,
  DataTable,
  Dropdown,
  EmptyState,
  IconArrowRight,
  IconDelete,
  IconEdit,
  IconMore,
  IconPlus,
  SectionError,
  Spin,
  StatusTag,
  type DataTableColumn,
} from '@/shared/ui'
import { useWorkspaces, type WorkspaceDto } from '../api'
import { CreateWorkspaceModal } from '../components/CreateWorkspaceModal'
import { DeleteWorkspaceDialog } from '../components/DeleteWorkspaceDialog'
import { EditWorkspaceModal } from '../components/EditWorkspaceModal'
import { canManageWorkspace } from '../model/member-role'
import { useEnterWorkspace } from '../model/use-enter-workspace'

/** Every Workspace the signed-in person is in: open, rename, delete, or make a new one. */
export default function WorkspacesPage() {
  const { t } = useTranslation('workspaces')
  const navigate = useNavigate()
  const { workspaceId, setWorkspace } = useActiveWorkspace()
  const enterWorkspace = useEnterWorkspace()
  const workspaces = useWorkspaces()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<WorkspaceDto | null>(null)
  const [deleting, setDeleting] = useState<WorkspaceDto | null>(null)

  const columns = useMemo<DataTableColumn<WorkspaceDto>[]>(() => {
    const open = async (workspace: WorkspaceDto) => {
      if (workspace.id !== workspaceId)
        await enterWorkspace(workspace.id).catch(() => setWorkspace(workspace.id))
      navigate('/')
    }
    return [
      {
        key: 'name',
        title: t('page.columns.name'),
        size: 180,
        render: (_, workspace) => (
          <span className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="min-w-0 truncate rounded-sm text-label-md text-text-primary outline-none hover:text-link focus-visible:focus-ring"
              onClick={() => void open(workspace)}
            >
              {workspace.name}
            </button>
            {workspace.id === workspaceId ? (
              <StatusTag tone="brand">{t('page.current')}</StatusTag>
            ) : null}
          </span>
        ),
      },
      {
        key: 'role',
        title: t('page.columns.role'),
        size: 112,
        render: (_, workspace) => t(`roles.${workspace.role}`),
      },
      {
        key: 'actions',
        title: '',
        label: t('page.columns.actions'),
        size: 56,
        align: 'end',
        render: (_, workspace) => (
          <Dropdown
            placement="bottomRight"
            items={[
              { key: 'open', label: t('page.open'), icon: <IconArrowRight /> },
              ...(canManageWorkspace(workspace.role)
                ? [{ key: 'edit', label: t('page.rename'), icon: <IconEdit /> }]
                : []),
              ...(workspace.role === 'owner'
                ? [
                    {
                      key: 'delete',
                      label: t('deleteModal.confirm'),
                      icon: <IconDelete />,
                      danger: true,
                    },
                  ]
                : []),
            ]}
            onSelect={(key) => {
              if (key === 'open') void open(workspace)
              else if (key === 'edit') setEditing(workspace)
              else setDeleting(workspace)
            }}
          >
            <Button
              size="sm"
              variant="ghost"
              icon={<IconMore />}
              aria-label={t('page.actionsFor', { name: workspace.name })}
            />
          </Dropdown>
        ),
      },
    ]
  }, [enterWorkspace, navigate, setWorkspace, t, workspaceId])

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-heading-2 font-semibold text-text-primary">{t('page.title')}</h1>
          <p className="mt-1 text-body-md text-text-tertiary">{t('page.description')}</p>
        </div>
        <Button variant="primary" icon={<IconPlus />} onClick={() => setCreating(true)}>
          {t('switcher.create')}
        </Button>
      </header>

      {workspaces.isPending ? (
        <div className="flex justify-center py-12">
          <Spin size="lg" />
        </div>
      ) : workspaces.isError ? (
        <SectionError
          title={t('page.loadError')}
          retryLabel={t('page.retry')}
          onRetry={() => void workspaces.refetch()}
        />
      ) : (
        <div className="grid gap-2">
          <DataTable
            data={workspaces.data}
            columns={columns}
            getRowId={(workspace) => workspace.id}
            ariaLabel={t('page.title')}
            emptyState={
              <EmptyState title={t('page.empty')} description={t('page.emptyDescription')} />
            }
          />
          <PlanUsageLine item="workspaces" />
        </div>
      )}

      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
      <EditWorkspaceModal
        workspace={editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
      {deleting ? (
        <DeleteWorkspaceDialog workspace={deleting} onClose={() => setDeleting(null)} />
      ) : null}
    </div>
  )
}
