import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useInstagramPostCheck,
  type InstagramPostProblem,
  type InstagramPostType,
  type InstagramPostWarning,
} from '../../api'
import {
  composerCaptionFor,
  instagramFileProblem,
  isInstagramCaptionValid,
  isStoryPost,
  type ComposerMedia,
  type MediaFacts,
  type PlanningComposerDraft,
} from '../../model'

export type InstagramCheck = {
  /** What is wrong with each file, by its id. */
  problems: Record<string, InstagramPostProblem>
  /** What Instagram will change in each file, by its id. */
  warnings: Record<string, InstagramPostWarning['code'][]>
  /** A file of the post was made with AI, so Instagram labels the post. */
  aiMade: boolean
  /** The post cannot go out as it is; drafts can still be saved. */
  blocked: boolean
}

/**
 * Checks an Instagram post while it is written: picked files in the browser at once, stored ones
 * by the API. If the API cannot answer, the post is still checked when it is saved.
 */
export function useInstagramCheck(
  brandId: string | null,
  draft: PlanningComposerDraft,
): InstagramCheck {
  const type = draft.platform === 'instagram' ? (draft.postType as InstagramPostType) : null
  const facts = usePickedMediaFacts(type ? draft.media : NO_MEDIA)
  const stored = draft.media.filter((item) => !item.file).map((item) => item.id)
  const { data } = useInstagramPostCheck(brandId, type, stored)

  return useMemo(() => {
    const problems: InstagramCheck['problems'] = {}
    const warnings: InstagramCheck['warnings'] = {}
    if (!type) return { problems, warnings, aiMade: false, blocked: false }
    for (const item of draft.media) {
      const known = facts[item.id]
      const problem = known ? instagramFileProblem(type, item.id, known) : null
      if (problem) problems[item.id] = problem
    }
    const current = new Set(draft.media.map((item) => item.id))
    for (const problem of data?.problems ?? [])
      if (problem.mediaId && current.has(problem.mediaId)) problems[problem.mediaId] = problem
    for (const { mediaId, code } of data?.warnings ?? [])
      if (mediaId && current.has(mediaId) && !problems[mediaId])
        warnings[mediaId] = [...(warnings[mediaId] ?? []), code]
    const captions = isStoryPost(type)
      ? []
      : draft.targetIds.length
        ? draft.targetIds.map((id) => composerCaptionFor(draft, id))
        : [draft.caption]
    return {
      problems,
      warnings,
      aiMade: Boolean(data?.media.some((item) => item.aiMade && current.has(item.id))),
      blocked: Object.keys(problems).length > 0 || !captions.every(isInstagramCaptionValid),
    }
  }, [data, draft, facts, type])
}

const NO_MEDIA: ComposerMedia[] = []

/** Width, height and length of the files picked on this screen, read from the files themselves. */
function usePickedMediaFacts(media: ComposerMedia[]): Record<string, MediaFacts> {
  const [facts, setFacts] = useState<Record<string, MediaFacts>>({})
  const started = useRef(new Set<string>())
  useEffect(() => {
    for (const item of media) {
      if (!item.file || started.current.has(item.id)) continue
      started.current.add(item.id)
      void readMediaFacts(item).then((read) => {
        if (read) setFacts((current) => ({ ...current, [item.id]: read }))
      })
    }
  }, [media])
  return facts
}

/** `null` when the browser cannot read the file; the API then says so once it is stored. */
function readMediaFacts(item: ComposerMedia): Promise<MediaFacts | null> {
  return new Promise((resolve) => {
    if (item.type === 'image') {
      const image = new Image()
      image.onload = () =>
        resolve(
          image.naturalHeight
            ? {
                type: 'image',
                size: item.size,
                width: image.naturalWidth,
                height: image.naturalHeight,
              }
            : null,
        )
      image.onerror = () => resolve(null)
      image.src = item.url
      return
    }
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      resolve(
        video.videoHeight
          ? {
              type: 'video',
              size: item.size,
              width: video.videoWidth,
              height: video.videoHeight,
              durationMs: Number.isFinite(video.duration) ? video.duration * 1000 : undefined,
            }
          : null,
      )
      video.removeAttribute('src')
      video.load()
    }
    video.onerror = () => resolve(null)
    video.src = item.url
  })
}
