import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDateTime, formatNumber, type AppLocale } from '@/shared/i18n'
import { formatPercent } from '@/shared/lib/analyticsFormat'
import {
  Avatar,
  Button,
  DataTable,
  EmptyState,
  IconInfo,
  IconOpen,
  Input,
  Pagination,
  SectionError,
  Select,
  Spin,
  Tooltip,
  type DataTableColumn,
  type DataTableSorting,
} from '@/shared/ui'
import {
  INSTAGRAM_PRODUCT_TYPES,
  useInstagramMedia,
  type InstagramMediaItemDto,
  type InstagramMediaSort,
  type InstagramProductType,
  type InstagramQuery,
} from '../api'
import { instagramMediaDetailPath } from '../config/instagram.routes'
import { orDash } from '../model/format'
import { InstagramThumbnail } from './InstagramThumbnail'

/** Figure columns: the sort key is also the field it shows. */
const METRICS = [
  'views',
  'viewers',
  'interactions',
  'likes',
  'comments',
  'saves',
  'shares',
  'engagementRate',
] as const satisfies ReadonlyArray<InstagramMediaSort & keyof InstagramMediaItemDto>
const HINTED = ['views', 'viewers', 'engagementRate'] as const
type Hinted = (typeof HINTED)[number]

const DEFAULT_LIMIT = 20

/** Every post, Reel and story published in the period: search, type, sort and page. */
export function InstagramPostsTab({ brandId, query }: { brandId: string; query: InstagramQuery }) {
  const { t, i18n } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const navigate = useNavigate()
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [type, setType] = useState<'all' | InstagramProductType>('all')
  const [limit, setLimit] = useState(DEFAULT_LIMIT)
  const [sorting, setSorting] = useState<DataTableSorting[]>([
    { columnKey: 'createdTime', direction: 'desc' },
  ])
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search), 400)
    return () => window.clearTimeout(timeout)
  }, [search])
  // Any change to what is listed starts again from the first page.
  const listKey = JSON.stringify([query, debouncedSearch, type, limit, sorting])
  const [pageState, setPageState] = useState({ listKey, page: 1 })
  const page = pageState.listKey === listKey ? pageState.page : 1
  const posts = useInstagramMedia(brandId, {
    ...query,
    type,
    page,
    limit,
    search: debouncedSearch,
    sortBy: (sorting[0]?.columnKey as InstagramMediaSort) ?? 'createdTime',
    sortOrder: sorting[0]?.direction ?? 'desc',
  })

  const columns = useMemo<DataTableColumn<InstagramMediaItemDto>[]>(
    () => [
      {
        key: 'post',
        title: t('posts.columns.post'),
        width: 'content',
        size: 300,
        minSize: 230,
        render: (_, post) => (
          <div className="flex min-w-56 items-center gap-3">
            <InstagramThumbnail url={post.thumbnailUrl} productType={post.productType} />
            <span className="line-clamp-2 min-w-0 text-body-sm text-text-primary">
              {post.caption || t('posts.noCaption')}
            </span>
          </div>
        ),
      },
      {
        key: 'type',
        title: t('posts.columns.type'),
        width: 'compact',
        size: 150,
        minSize: 120,
        render: (_, post) => (
          <span className="grid">
            <span>{t(`types.${post.productType}`)}</span>
            {post.expiresAt ? (
              <span className="text-caption text-text-tertiary">
                {Date.parse(post.expiresAt) > Date.now()
                  ? t('posts.storyEnds', { time: formatDateTime(post.expiresAt, locale) })
                  : t('posts.storyEnded')}
              </span>
            ) : null}
          </span>
        ),
      },
      {
        key: 'account',
        title: t('posts.columns.account'),
        width: 'wide',
        size: 205,
        minSize: 155,
        render: (_, post) => (
          <span className="flex items-center gap-2">
            <Avatar name={post.accountName} src={post.accountAvatarUrl} size="sm" />
            <span className="grid min-w-0">
              <span className="line-clamp-1">{post.accountName}</span>
              {post.accountUsername ? (
                <span className="truncate text-caption text-text-tertiary">
                  @{post.accountUsername}
                </span>
              ) : null}
            </span>
          </span>
        ),
      },
      {
        key: 'createdTime',
        title: t('posts.columns.publishedAt'),
        width: 'wide',
        size: 175,
        minSize: 160,
        sortable: true,
        render: (_, post) => (
          <span className="whitespace-nowrap">{formatDateTime(post.createdAt, locale)}</span>
        ),
      },
      ...METRICS.map((key): DataTableColumn<InstagramMediaItemDto> => {
        const hint = HINTED.find((item): item is Hinted => item === key)
        return {
          key,
          label: t(`posts.columns.${key}`),
          title: hint ? (
            <span className="inline-flex items-center gap-1">
              {t(`posts.columns.${key}`)}
              <Tooltip title={t(`posts.hints.${hint}`)}>
                <span
                  className="inline-flex text-text-tertiary"
                  // The hint must not sort the column it sits in.
                  onClick={(event) => event.stopPropagation()}
                >
                  <IconInfo aria-hidden />
                </span>
              </Tooltip>
            </span>
          ) : (
            t(`posts.columns.${key}`)
          ),
          width: 'compact',
          size: 148,
          minSize: 132,
          align: 'end',
          sortable: true,
          render: (_, post) => (
            <span className="whitespace-nowrap tabular-nums">
              {orDash(post[key], (value) =>
                key === 'engagementRate'
                  ? formatPercent(value, locale)
                  : formatNumber(value, locale),
              )}
            </span>
          ),
        }
      }),
      {
        key: 'link',
        title: '',
        width: 'actions',
        size: 30,
        fixed: 'right',
        reorderable: false,
        render: (_, post) =>
          post.permalink ? (
            <a
              href={post.permalink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('posts.open')}
              className="text-action-primary"
              onClick={(event) => event.stopPropagation()}
            >
              <IconOpen aria-hidden />
            </a>
          ) : (
            '—'
          ),
      },
    ],
    [locale, t],
  )

  if (posts.isPending)
    return (
      <div role="status" aria-label={t('common.loading')} className="flex justify-center py-16">
        <Spin size="lg" />
      </div>
    )
  if (posts.isError)
    return (
      <SectionError
        title={errorMessage(posts.error, t('common.loadError'))}
        retryLabel={t('common.retry')}
        onRetry={() => void posts.refetch()}
      />
    )

  return (
    <div className="grid gap-4">
      <DataTable
        data={posts.data.items}
        columns={columns}
        title={t('posts.title')}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={t('posts.type')}
              value={type}
              showSearch={false}
              className="w-40"
              onChange={(event) => setType(event.target.value as typeof type)}
              options={[
                { value: 'all', label: t('posts.allTypes') },
                ...INSTAGRAM_PRODUCT_TYPES.map((value) => ({
                  value,
                  label: t(`types.${value}`),
                })),
              ]}
            />
            <Input
              className="w-[260px] max-w-full"
              type="search"
              value={search}
              placeholder={t('posts.search')}
              aria-label={t('posts.search')}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        }
        emptyState={
          <EmptyState
            title={t('posts.empty')}
            description={t('posts.emptyDescription')}
            action={
              search ? <Button onClick={() => setSearch('')}>{t('posts.clear')}</Button> : undefined
            }
          />
        }
        getRowId={(post) => post.id}
        // The details screen goes back to this list with the same filters.
        onRowClick={(post) =>
          navigate(instagramMediaDetailPath(post.id), { state: { from: location.search } })
        }
        showColumnSettings
        columnPersistenceKey={`instagram-posts:${brandId}:v1`}
        manualSorting
        sorting={sorting}
        onSortingChange={(value) => setSorting(value.slice(0, 1))}
      />
      {posts.data.total ? (
        <div className="flex justify-end">
          <Pagination
            compact
            current={page}
            pageSize={limit}
            total={posts.data.total}
            pageSizeOptions={[20, 50, 100]}
            onChange={(nextPage, nextLimit) => {
              if (nextLimit !== limit) setLimit(Math.min(nextLimit, 100))
              else setPageState({ listKey, page: nextPage })
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
