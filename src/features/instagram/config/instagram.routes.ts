/** Paths of the Instagram screens; the app router registers them from here. */
export const INSTAGRAM_ROUTES = {
  OVERVIEW: '/platforms/instagram/overview',
  POST_DETAIL: '/platforms/instagram/overview/posts/:mediaId',
} as const

export const instagramMediaDetailPath = (mediaId: string): string =>
  INSTAGRAM_ROUTES.POST_DETAIL.replace(':mediaId', encodeURIComponent(mediaId))
