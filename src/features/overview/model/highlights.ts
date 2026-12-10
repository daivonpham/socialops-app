import type { OverviewDetailsDto, OverviewPlatform, OverviewSummaryDto } from '../api'

/**
 * One finding for the "What stands out" card. `key` names its sentence under `highlights.`;
 * the screen formats the values. `tone` says whether it is good news, bad news or a tip.
 */
export type Highlight = {
  key:
    | 'viewsUp'
    | 'viewsDown'
    | 'growthDriver'
    | 'efficientPlatform'
    | 'engagementGap'
    | 'postingDown'
    | 'followersLost'
    | 'accountDropped'
    | 'bestTime'
    | 'bestFormat'
  tone: 'positive' | 'negative' | 'tip'
  platform?: OverviewPlatform
  values: Record<string, string | number>
}

/** A change smaller than this is noise, not news. */
const NOTABLE_CHANGE = 10
/** Points by which a platform's share of views must beat its share of posts. */
const NOTABLE_SHARE_GAP = 15
const MAX_HIGHLIGHTS = 6
/** Direction first, then what went wrong, then what to do about it. */
const PRIORITY: Highlight['key'][] = [
  'viewsUp',
  'viewsDown',
  'growthDriver',
  'accountDropped',
  'postingDown',
  'followersLost',
  'efficientPlatform',
  'engagementGap',
  'bestTime',
  'bestFormat',
]

/**
 * What a marketing lead should notice first, most important first: where the Brand is heading,
 * which platform drives it, where effort pays off, what went wrong, then when and what to post.
 */
export function buildHighlights(
  summary: OverviewSummaryDto,
  details?: OverviewDetailsDto,
): Highlight[] {
  const result: Highlight[] = []
  const active = summary.platforms.filter((row) => row.accounts > 0)
  const views = summary.kpis.views

  if (views.change !== null && Math.abs(views.change) >= NOTABLE_CHANGE)
    result.push({
      key: views.change > 0 ? 'viewsUp' : 'viewsDown',
      tone: views.change > 0 ? 'positive' : 'negative',
      values: { change: Math.abs(views.change) },
    })

  // The platform that added (or lost) the most views, when both moved.
  if (active.length > 1 && views.change !== null) {
    const deltas = active
      .filter((row) => row.viewsChange !== null)
      .map((row) => ({ row, delta: row.views - previousOf(row.views, row.viewsChange!) }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    const top = deltas[0]
    const total = deltas.reduce((sum, item) => sum + item.delta, 0)
    if (deltas.length > 1 && top && top.delta > 0 && total > 0 && top.delta / total >= 0.6)
      result.push({
        key: 'growthDriver',
        tone: 'positive',
        platform: top.row.platform,
        values: { share: Math.min(100, Math.round((top.delta / total) * 100)) },
      })
  }

  if (active.length > 1) {
    const efficient = [...active]
      .filter((row) => row.posts > 0)
      .sort((a, b) => b.share.views - b.share.posts - (a.share.views - a.share.posts))[0]
    if (efficient && efficient.share.views - efficient.share.posts >= NOTABLE_SHARE_GAP)
      result.push({
        key: 'efficientPlatform',
        tone: 'tip',
        platform: efficient.platform,
        values: { posts: efficient.share.posts, views: efficient.share.views },
      })

    const [higher, lower] = [...active].sort((a, b) => b.engagementRate - a.engagementRate)
    if (
      higher &&
      lower &&
      lower.engagementRate > 0 &&
      higher.engagementRate / lower.engagementRate >= 1.5
    )
      result.push({
        key: 'engagementGap',
        tone: 'tip',
        platform: higher.platform,
        values: {
          rate: higher.engagementRate,
          times: Math.round((higher.engagementRate / lower.engagementRate) * 10) / 10,
          other: lower.platform,
          otherRate: lower.engagementRate,
        },
      })
  }

  const posts = summary.kpis.posts
  if (posts.change !== null && posts.change <= -30)
    result.push({
      key: 'postingDown',
      tone: 'negative',
      values: { change: Math.abs(posts.change) },
    })

  for (const row of active)
    if (row.netFollowers < 0)
      result.push({
        key: 'followersLost',
        tone: 'negative',
        platform: row.platform,
        values: { count: Math.abs(row.netFollowers) },
      })

  const dropped = summary.accounts
    .filter((row) => row.viewsChange !== null && row.viewsChange <= -30)
    .sort((a, b) => a.viewsChange! - b.viewsChange!)[0]
  if (dropped && summary.accounts.length > 1)
    result.push({
      key: 'accountDropped',
      tone: 'negative',
      platform: dropped.platform,
      values: { name: dropped.name, change: Math.abs(dropped.viewsChange!) },
    })

  if (details?.postingTimes.best)
    result.push({
      key: 'bestTime',
      tone: 'tip',
      values: { day: details.postingTimes.best.day, slot: details.postingTimes.best.slot },
    })

  const format = details?.formats.find((item) => item.posts >= 2)
  if (format && details!.formats.filter((item) => item.posts >= 2).length > 1)
    result.push({
      key: 'bestFormat',
      tone: 'tip',
      platform: format.platform,
      values: { format: format.format, rate: format.engagementRate },
    })

  return result
    .sort((a, b) => PRIORITY.indexOf(a.key) - PRIORITY.indexOf(b.key))
    .slice(0, MAX_HIGHLIGHTS)
}

/** The previous value behind a value and its percent change. */
function previousOf(value: number, change: number): number {
  return change === -100 ? 0 : value / (1 + change / 100)
}
