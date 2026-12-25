/**
 * Shared translations for API and client error codes. Mirrors socialops-api
 * `src/infrastructure/http/errors/catalog`; a feature namespace may override a code under its own
 * `errors.<CODE>` key when the screen needs more specific wording.
 */
export const errorsEnUS = {
  codes: {
    // Client and transport
    UNKNOWN: 'Something went wrong. Please try again.',
    NETWORK_ERROR: 'Cannot reach the server. Check your connection and try again.',
    TIMEOUT: 'The server took too long to respond. Please try again.',
    CANCELLED: 'The request was cancelled.',
    SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Please try again shortly.',
    PAYLOAD_TOO_LARGE: 'The file or request is too large.',
    REPORT_PDF_TIMEOUT: 'The PDF is taking too long. Please try again.',

    // Common
    RESOURCE_NOT_FOUND: 'This item no longer exists or you cannot access it.',
    VALIDATION_FAILED: 'Some information is invalid. Check it and try again.',
    RESOURCE_CONFLICT: 'An item with these details already exists.',
    AUTHENTICATION_REQUIRED: 'Your session has ended. Sign in again.',
    FORBIDDEN: 'You do not have permission to do this.',
    PERMISSION_DENIED: 'You do not have permission to do this.',
    RATE_LIMIT_EXCEEDED: 'Too many requests. Wait a moment and try again.',
    UNSUPPORTED_MEDIA_TYPE: 'This file type is not supported.',
    HTTP_ERROR: 'The request could not be completed.',
    INTERNAL_ERROR: 'Something went wrong on our side. Please try again.',
    AI_AGENT_NOT_CONFIGURED: 'AI is not set up yet.',
    AI_PROVIDER_UNAVAILABLE: 'The AI service is busy. Try again in a few minutes.',
    AI_PROVIDER_FAILED: 'The AI service could not complete this request.',
    AI_QUOTA_EXCEEDED: 'This workspace has used its AI Credits for this period.',
    AI_MEMBER_QUOTA_EXCEEDED: 'Your share of Credits for this period is used up.',
    AI_PLAN_DISABLED: 'Your current plan does not include AI.',
    AI_PLAN_SEATS_EXCEEDED:
      'This workspace has more members than its plan allows, so only the owner can use AI for now.',
    AI_CREDITS_OVER_ALLOCATED: 'The Credits handed out would be more than the plan has.',
    AI_SUGGESTION_USED: 'This suggestion has already been used.',
    AI_ONBOARDING_BUSY: 'AI is already reading your posts. Please wait a moment.',
    AI_ONBOARDING_DONE: 'This Brand has already had its sample suggestions.',
    AI_CONVERSATION_ANSWERING:
      'The AI is still answering your last message. Wait for it to finish, then send again.',
    AI_ADVISOR_DAILY_LIMIT:
      'You have asked the advisor many free questions today. Try again tomorrow.',
    AI_CAPTION_BANNED_WORDS:
      "The AI's captions still had a word the Brand profile bans. Change the request or the banned words, then try again.",
    AI_CONVERSATION_BUSY: 'The AI is still answering in this chat. Delete it once it is done.',
    AI_DISABLED: 'AI generation is turned off right now.',
    AI_INVALID_OUTPUT: 'The AI could not produce a usable result. Try again.',
    AI_VIDEO_REJECTED:
      'The video service refused this video because of its content. Change the description and try again.',
    AI_VIDEO_TIMEOUT: 'The video took too long to make. Try again.',
    AI_MONTAGE_MEDIA_UNREADABLE:
      'A clip or photo you sent could not be read. Check the file and send it again.',
    AI_MONTAGE_FAILED: 'The video could not be edited. Try again.',
    AI_GENERATION_STOPPED: 'You stopped this turn.',
    AI_GENERATION_ABANDONED: 'This generation could not finish. Try again.',
    INVALID_DATE_RANGE: 'Choose a date range of 1 to 366 days.',
    IDEMPOTENCY_KEY_REUSED:
      'This request was already sent with different details. Reload and try again.',
    TOKEN_ENCRYPTION_NOT_CONFIGURED: 'Connections are not configured on the server yet.',
    INVALID_ENCRYPTED_TOKEN: 'A saved connection is invalid. Reconnect the account.',

    // List queries
    QUERY_JOIN_DEPTH_EXCEEDED: 'This filter is too complex.',
    QUERY_JOIN_LIMIT_EXCEEDED: 'This filter is too complex.',
    UNSUPPORTED_QUERY_FIELD: 'This filter is not supported.',
    EMPTY_QUERY_SELECT: 'Choose at least one column.',
    QUERY_FILTER_LIMIT_EXCEEDED: 'Too many filter values are selected.',
    INVALID_QUERY_RANGE: 'The start of the range must be before its end.',
    QUERY_SEARCH_TOO_LONG: 'The search text is too long.',
    INVALID_QUERY_DATE: 'A date filter is invalid.',
    INVALID_PAGINATION: 'The page number is invalid.',
    INVALID_QUERY_FILTER: 'A filter value is invalid.',

    // Account
    INVALID_SESSION: 'Your session has ended. Sign in again.',
    INVALID_CREDENTIALS: 'Email or password is incorrect.',
    UNTRUSTED_ORIGIN: 'This request was blocked for security reasons.',
    EMAIL_ALREADY_REGISTERED: 'An account already exists for this email.',
    EMAIL_NOT_VERIFIED: 'Verify your email first.',
    ACCOUNT_DISABLED: 'This account is disabled.',
    INVALID_OR_EXPIRED_TOKEN: 'This link is invalid or has expired.',
    CURRENT_PASSWORD_INCORRECT: 'Your current password is incorrect.',
    PASSWORD_NOT_SET: 'Your account has no password yet. Set one through the email link.',
    OAUTH_NOT_CONFIGURED: 'Google sign-in is not configured.',
    INVALID_OAUTH_STATE: 'The sign-in session expired. Please try again.',

    // Workspaces and invitations
    WORKSPACE_ACCESS_DENIED: 'You do not have access to this workspace.',
    WORKSPACE_SEAT_LIMIT_REACHED: 'This workspace has reached the members its plan allows.',
    PLAN_WORKSPACE_LIMIT_REACHED:
      'Your plan has no room for another Workspace. Upgrade to create more.',
    PLAN_BRAND_LIMIT_REACHED:
      'The plan has no room for another Brand. The Owner can upgrade it to create more.',
    PLAN_CHANNEL_LIMIT_REACHED:
      'The plan has no room for another channel. The Owner can upgrade it to connect more.',
    PLAN_REPORT_EXPORT_NOT_INCLUDED: 'The current plan does not include exporting reports.',
    PLAN_ITEM_LOCKED:
      'This is locked: it is over the plan. The Owner can upgrade to open it again.',
    PAYMENT_CLOSED: 'Plans cannot be bought in the app yet. Contact SocialOps.',
    PAYMENT_PLAN_UNAVAILABLE: 'This plan cannot be bought now.',
    PAYMENT_PRICE_CHANGED: 'The amount has just changed. Check it before you pay.',
    PAYMENT_ORDER_OPEN: 'Another order is being prepared. Try again in a few minutes.',
    PAYMENT_ALREADY_RECEIVED:
      'We already received money for the previous order. Do not pay again; check your plan.',
    PAYMENT_PROVIDER_UNAVAILABLE:
      'The payment provider is not answering. Try again in a few minutes.',
    PLAN_CHOICE_CLOSED: 'The time to choose what to keep is over.',
    PLAN_CHOICE_INVALID: 'This choice does not fit the plan. Reload the page and choose again.',
    WORKSPACE_OWNER_REQUIRED: 'Only the workspace owner can do this.',
    OWNER_ROLE_PROTECTED: 'The owner role cannot be changed or removed.',
    OWNER_REQUIRED_FOR_FULL_ACCESS: 'Only the owner can grant or change full access.',
    MEMBER_HAS_FULL_ACCESS: 'The owner and full-access members always have access to every brand.',
    MEMBER_OUT_OF_SCOPE: 'This member works outside the brands and Pages you manage.',
    MEMBER_ACCESS_OUT_OF_SCOPE: 'You can only grant brands and Pages you manage.',
    OWNER_CANNOT_LEAVE: 'The owner cannot leave the workspace.',
    SELF_ACCESS_CHANGE_NOT_ALLOWED: 'You cannot change your own access.',
    SELF_ROLE_CHANGE_NOT_ALLOWED: 'You cannot change your own role.',
    SELF_REMOVAL_NOT_ALLOWED: 'You cannot remove yourself.',
    DUPLICATE_BRAND_ACCESS: 'Each brand can only be listed once.',
    INVALID_INVITATION_ROLE: 'The owner role cannot be assigned by invitation.',
    ALREADY_WORKSPACE_MEMBER: 'This person is already a member of the workspace.',
    INVITATION_NOT_PENDING: 'This invitation is no longer pending.',
    INVITATION_EXPIRED: 'This invitation has expired.',
    INVITATION_EMAIL_MISMATCH: 'This invitation was sent to a different email.',
    INVALID_INVITATION: 'This invitation is invalid or no longer available.',

    // Brands and access
    BRAND_ACCESS_DENIED: 'You do not have access to this brand.',
    PAGE_ACCESS_DENIED: 'You do not have access to this channel.',
    PAGE_ACCESS_RESTRICTED: 'This action needs access to every channel of the brand.',

    // Media
    MEDIA_STORAGE_NOT_CONFIGURED: 'Media storage is not configured.',
    MEDIA_TOO_LARGE: 'This file is larger than allowed.',
    MEDIA_QUOTA_EXCEEDED: 'The workspace has used all of its media storage.',
    MEDIA_REJECTED: 'This file was rejected. Upload a different one.',
    MEDIA_UPLOAD_INCOMPLETE: 'The upload did not finish. Upload the file again.',
    INVALID_MEDIA: 'This file does not match its type or size, or belongs to another brand.',
    DUPLICATE_MEDIA: 'The same file is attached twice.',
    INVALID_AVATAR: 'The image must be 5 MB or smaller.',
    INVALID_AVATAR_TYPE: 'Use a JPEG, PNG or WebP image.',
    INVALID_AVATAR_DIMENSIONS: 'The image dimensions are not supported.',

    // Planning
    CONTENT_VERSION_CONFLICT:
      'This post was changed by someone else. Reload to see the latest version.',
    CONTENT_CANCELLED: 'This post was deleted.',
    CONTENT_NOT_EDITABLE: 'This post cannot be edited right now.',
    CONTENT_NOT_RESCHEDULABLE: 'This post cannot be rescheduled.',
    CONTENT_NOT_APPROVABLE: 'Only drafts can change approval.',
    CONTENT_NOT_CANCELLABLE: 'This post has started publishing and cannot be cancelled.',
    CONTENT_NOT_DELETABLE: 'This post cannot be deleted right now.',
    CONTENT_REVIEW_REQUIRED: 'Review this post before trying again.',
    APPROVAL_NOT_PENDING: 'Submit the post for approval first.',
    APPROVAL_SCHEDULE_EXPIRED: 'The scheduled time has passed. Publish now or choose a new time.',
    APPROVAL_WITHDRAW_NOT_ALLOWED: 'Only the member who submitted this post can withdraw it.',
    CONTENT_PENDING_APPROVAL: 'This post is waiting for approval and cannot be published yet.',
    PUBLISH_REQUIRES_APPROVAL:
      'Your role must submit posts for approval before they are published.',
    SCHEDULE_IN_PAST: 'Choose a time in the future.',
    INVALID_SCHEDULE: 'Every channel needs a schedule in the future.',
    DUPLICATE_PUBLICATION_TARGET: 'Each channel can only be selected once.',
    INVALID_PUBLICATION_TARGET: 'One or more selected channels are unavailable.',
    PLATFORM_PUBLISHING_UNAVAILABLE: 'Publishing is not available for this platform yet.',
    INVALID_CONTENT_TYPE: 'This content type does not match the platform.',
    UNSUPPORTED_PUBLISH_TYPE: 'This format cannot be published.',
    CONTENT_REQUIRED: 'Add text, a link or media.',
    TARGET_CAPTION_REQUIRED: 'Every account needs its own caption.',
    INVALID_FEED_MEDIA: 'Use one video, up to ten photos, or one link.',
    VIDEO_REQUIRED: 'This format needs exactly one video.',
    STORY_MEDIA_REQUIRED: 'A story needs exactly one photo or video.',
    NOT_SELECTED: 'This channel was not selected.',
    PUBLICATION_NOT_RETRYABLE: 'This channel cannot be retried yet.',
    PUBLICATION_NOT_EDITABLE: 'This post is not published on this channel.',
    PUBLICATION_NOT_DISCARDABLE: 'Only failed or uncertain posts can be removed here.',
    PUBLISHED_EDIT_UNSUPPORTED: 'The caption of this format cannot be edited.',
    PUBLICATION_EDIT_NOT_UNKNOWN: 'Only an uncertain caption edit can be dismissed.',
    EDIT_INTENT_MISSING: 'The caption edit could not be found. Edit it again.',
    WORKER_INTERRUPTED: 'Publishing was interrupted. Check the post on the platform.',

    // Reports
    REPORT_CONFIG_INVALID: 'The report settings are invalid.',
    REPORT_NAME_REQUIRED: 'Enter a report name.',
    REPORT_VERSION_CONFLICT: 'Someone else changed this report. Reload to see the latest version.',
    REPORT_BRAND_MISSING: 'The brand of this report no longer exists.',
    REPORT_PAGE_ACCESS_DENIED: 'One or more channels in this report are unavailable to you.',
    REPORT_NO_PAGES: 'No connected channels are available.',
    REPORT_REFRESH_RANGE_INVALID: 'The refresh period is invalid.',
    REPORT_REFRESH_PAGES_INVALID: 'The channel selection is invalid.',
    REPORT_REFRESH_CONFLICT: 'The refresh could not be queued. Please try again.',
    REPORT_REFRESH_QUEUE_UNAVAILABLE: 'Refreshing is temporarily unavailable.',
    REPORT_REFRESH_FAILED: 'The report data could not be refreshed.',
    REPORT_EXPORT_SOURCE_INVALID: 'The export request is invalid.',
    REPORT_EXPORT_TOO_LARGE: 'Narrow the report period to export fewer than 20,000 rows.',
    REPORT_EXPORT_IN_PROGRESS: 'This export is already running.',
    REPORT_TABLE_NOT_INCLUDED: 'Turn on this section of the report before exporting it.',
    REPORT_PDF_DISABLED: 'PDF export is turned off.',
    REPORT_PDF_UNAVAILABLE: 'PDF export is not available right now.',
    REPORT_PDF_FAILED: 'The PDF could not be created.',

    // Facebook
    FACEBOOK_NOT_CONFIGURED: 'Facebook is not configured.',
    FACEBOOK_OAUTH_FAILED: 'Facebook sign-in failed. Please try again.',
    FACEBOOK_LONG_LIVED_TOKEN_FAILED: 'Facebook sign-in failed. Please try again.',
    FACEBOOK_TOKEN_INVALID: 'Facebook sign-in failed. Please try again.',
    INVALID_SIGNED_REQUEST: 'The Facebook request is invalid.',
    FACEBOOK_TOKEN_EXPIRED: 'The Facebook connection expired. Reconnect Facebook.',
    FACEBOOK_REAUTHORIZATION_REQUIRED: 'Reconnect Facebook to continue.',
    FACEBOOK_RECONNECT_REQUIRED: 'Reconnect this Facebook Page.',
    FACEBOOK_CONNECTION_UNAVAILABLE: 'The Facebook connection needs to be renewed.',
    FACEBOOK_PERMISSION_MISSING: 'Facebook permissions are missing. Grant them again.',
    FACEBOOK_COMMENT_PERMISSION_MISSING:
      'The connected Facebook account cannot comment on the Page. Ask a Page admin for Community activity access, then reconnect.',
    FACEBOOK_PUBLISH_PERMISSION_MISSING: 'You cannot publish content on this Facebook Page.',
    PAGE_DISCONNECTED: 'This Page is disconnected. Reconnect it.',
    FACEBOOK_PAGE_DISCONNECTED: 'This Page is disconnected. Reconnect it.',
    FACEBOOK_TOKEN_MISSING: 'Reconnect this Facebook Page.',
    FACEBOOK_PAGE_TOKEN_MISSING: 'Reconnect this Facebook Page.',
    INVALID_FACEBOOK_PAGE_SELECTION: 'One or more selected Pages are unavailable.',
    FACEBOOK_POST_LIST_TOO_LARGE: 'This period has too many posts. Choose a shorter period.',
    FACEBOOK_POST_NOT_VERIFIABLE:
      'Facebook did not confirm the result. Check the post on Facebook.',
    FACEBOOK_SYNC_RECENTLY_REQUESTED: 'A refresh was requested recently. Try again later.',
    FACEBOOK_RATE_LIMITED: 'Facebook is limiting requests. Try again in a few minutes.',
    FACEBOOK_UNAVAILABLE: 'Facebook is temporarily unavailable.',
    FACEBOOK_REQUEST_FAILED: 'Facebook rejected the request.',
    FACEBOOK_OUTCOME_UNKNOWN: 'Facebook did not confirm the result. Check the post on Facebook.',
    FACEBOOK_PROCESSING_TIMEOUT: 'Facebook is still processing the post.',
    FACEBOOK_INVALID_UPLOAD_SESSION: 'Facebook could not start the upload. Please try again.',
    FACEBOOK_INVALID_UPLOAD_URL: 'Facebook could not start the upload. Please try again.',
    FACEBOOK_DELETE_FAILED: 'Facebook could not delete the post.',
    FACEBOOK_REVOKE_FAILED: 'Facebook access could not be revoked.',
    FACEBOOK_SYNC_FAILED: 'Facebook data could not be synced.',
    FACEBOOK_TOKEN_CHECK_FAILED: 'The Facebook connection could not be checked.',

    // Google
    GOOGLE_AUTH_FAILED: 'Google sign-in failed. Please try again.',
    GOOGLE_AUTH_CANCELLED: 'Google sign-in was cancelled.',
    GOOGLE_EMAIL_NOT_VERIFIED: 'Verify your Google email first.',
    GOOGLE_NOT_CONNECTED: 'Connect a Google account first.',
    GOOGLE_REAUTHORIZATION_REQUIRED: 'Reconnect your Google account.',
    GOOGLE_PERMISSION_MISSING: 'Google Drive access was not granted.',
    GOOGLE_RATE_LIMITED: 'Google Sheets is busy. Try again shortly.',
    GOOGLE_SHEETS_UNAVAILABLE: 'Google Sheets is unavailable.',
    GOOGLE_SHEETS_NOT_ENABLED: 'Google Sheets is not enabled for this app.',
    GOOGLE_SHEETS_FAILED: 'Google Sheets could not create the spreadsheet.',

    // TikTok
    TIKTOK_NOT_CONFIGURED: 'TikTok is not configured.',
    TIKTOK_OAUTH_CANCELLED: 'TikTok connection was cancelled.',
    TIKTOK_OAUTH_FAILED: 'TikTok sign-in failed. Please try again.',
    TIKTOK_PERMISSION_MISSING: 'TikTok publishing permission was not granted.',
    TIKTOK_TOKEN_EXPIRED: 'The TikTok connection expired. Reconnect TikTok.',
    TIKTOK_RECONNECT_REQUIRED: 'Reconnect this TikTok account.',
    TIKTOK_IDENTITY_MISMATCH: 'The TikTok account could not be verified.',
    TIKTOK_REFRESH_BUSY: 'The TikTok connection is being refreshed. Try again shortly.',
    TIKTOK_REFRESH_CONFLICT: 'The TikTok connection could not be refreshed.',
    TIKTOK_RATE_LIMITED: 'TikTok is limiting requests. Try again in a few minutes.',
    TIKTOK_UNAVAILABLE: 'TikTok is temporarily unavailable.',
    TIKTOK_OUTCOME_UNKNOWN: 'TikTok did not confirm the result. Check the post on TikTok.',
    TIKTOK_REQUEST_FAILED: 'TikTok rejected the request.',
    TIKTOK_INVALID_RESPONSE: 'TikTok returned an invalid response.',
    TIKTOK_DAILY_POST_LIMIT:
      'This TikTok account reached its daily posting limit. Try again tomorrow or post in the TikTok app.',
    TIKTOK_POSTING_BANNED: 'TikTok does not let this account post right now.',
    TIKTOK_ACTIVE_USER_CAP:
      'SocialOps reached the number of accounts TikTok lets it post for today. Try again tomorrow.',
    TIKTOK_UNAUDITED_PRIVATE_ONLY:
      'Until TikTok approves SocialOps, posts can only go to private accounts and stay private.',
    TIKTOK_MEDIA_URL_UNVERIFIED: 'The media domain is not verified with TikTok yet.',
    TIKTOK_PRIVACY_LEVEL_INVALID:
      'The chosen audience is no longer available for this TikTok account. Choose again.',
    TIKTOK_PENDING_SHARE_LIMIT:
      'Too many drafts are waiting in the TikTok inbox. Finish some in the app first.',
    TIKTOK_APP_VERSION_TOO_OLD: 'Update the TikTok app to receive photo drafts.',
    TIKTOK_POST_FILE_FORMAT: 'TikTok does not accept this file format.',
    TIKTOK_POST_DURATION: 'The video is too short or too long for this TikTok account.',
    TIKTOK_POST_FRAME_RATE: 'TikTok takes videos of 23 to 60 frames per second.',
    TIKTOK_POST_PICTURE_SIZE: 'TikTok does not accept this picture or video size.',
    TIKTOK_POST_PULL_FAILED: 'TikTok could not download the files. Try again.',
    TIKTOK_POST_CANCELLED: 'The TikTok post was cancelled.',
    TIKTOK_POST_AUTH_REMOVED:
      'The account removed SocialOps in TikTok while the post was processing.',
    TIKTOK_POST_SPAM_TEXT: 'TikTok flagged the caption as spam. Change it and try again.',
    TIKTOK_POST_SPAM: 'TikTok flagged the post as risky.',
    TIKTOK_POST_INTERNAL: 'TikTok failed to process the post. Try again.',
    TIKTOK_PROCESSING_TIMEOUT: 'TikTok is taking too long. Check the post in the TikTok app.',
    TIKTOK_WEBHOOK_SIGNATURE_INVALID: 'The TikTok notification could not be verified.',
    TIKTOK_PHOTOS_REQUIRED: 'A TikTok photo post needs 1 to 35 photos.',
    TIKTOK_CAPTION_TOO_LONG: 'The TikTok caption, title or description is too long.',
    TIKTOK_PRIVACY_REQUIRED: 'Choose who can view the TikTok post.',
    TIKTOK_COMMERCIAL_CHOICE_REQUIRED: 'Choose Your brand, Branded content or both.',
    TIKTOK_BRANDED_PRIVATE: 'Branded content cannot be private on TikTok.',
    TIKTOK_PUBLISHING_DISABLED: 'TikTok posting is not turned on yet. You can still save drafts.',

    // Instagram
    INSTAGRAM_NOT_AVAILABLE: 'Instagram is not open to this Workspace yet.',
    INSTAGRAM_NOT_CONFIGURED: 'The Instagram login is not set up on this server.',
    INSTAGRAM_OAUTH_CANCELLED: 'The Instagram connection was cancelled.',
    INSTAGRAM_OAUTH_FAILED: 'Instagram could not be connected. Try again.',
    INSTAGRAM_PUBLISH_DISABLED:
      'Posting to Instagram is turned off right now. You can still save drafts.',
    INSTAGRAM_TOKEN_EXPIRED: 'The Instagram connection has expired. Connect it again.',
    INSTAGRAM_PERMISSION_MISSING:
      'Instagram permissions are missing. Reconnect and allow all of them.',
    INSTAGRAM_PUBLISH_PERMISSION_MISSING:
      'This Instagram account does not allow posting. Reconnect and allow content publishing.',
    INSTAGRAM_INSIGHTS_PERMISSION_MISSING:
      'This Instagram account does not allow reading its figures. Reconnect and allow it.',
    INSTAGRAM_COMMENT_PERMISSION_MISSING:
      'This Instagram account does not allow commenting. Reconnect and allow it.',
    INSTAGRAM_ACCOUNT_NOT_SHARED:
      'The Instagram account is no longer shared with SocialOps. Reconnect and choose this account.',
    INSTAGRAM_ACCOUNT_NOT_PROFESSIONAL:
      'This is now a personal Instagram account. Switch it to Business or Creator in the Instagram app.',
    INSTAGRAM_ACCOUNT_DISCONNECTED: 'This Instagram account is disconnected. Connect it again.',
    INVALID_INSTAGRAM_ACCOUNT_SELECTION:
      'A chosen Instagram account is no longer available. Choose again.',
    INSTAGRAM_ACCOUNT_RESTRICTED:
      'Instagram restricts this account. Open the Instagram app to resolve it.',
    INSTAGRAM_SPAM_BLOCKED: 'Instagram blocked this post as spam. Do not post it again unchanged.',
    INSTAGRAM_DAILY_LIMIT:
      'This account reached Instagram’s limit of posts in 24 hours. Post again later.',
    INSTAGRAM_RATE_LIMITED: 'Instagram is limiting requests. Try again in a few minutes.',
    INSTAGRAM_UNAVAILABLE: 'Instagram is not responding right now. Try again in a few minutes.',
    INSTAGRAM_REQUEST_FAILED: 'Instagram refused the request.',
    INSTAGRAM_OUTCOME_UNKNOWN:
      'It is not known whether the post is on Instagram. Check it before posting again.',
    INSTAGRAM_NOT_PUBLISHED: 'Instagram did not publish this post. You can try again.',
    INSTAGRAM_PROCESSING_TIMEOUT:
      'Instagram took too long to process the file, so the post did not go out. You can try again.',
    INSTAGRAM_CONTAINER_MISSING: 'Instagram could not find the uploaded file. Try again.',
    INSTAGRAM_CONTAINER_EXPIRED: 'The file uploaded to Instagram has expired. Try again.',
    INSTAGRAM_MEDIA_FETCH_FAILED: 'Instagram could not download the file. Try again.',
    INSTAGRAM_MEDIA_REQUIRED: 'An Instagram post needs at least one photo or video.',
    INSTAGRAM_MEDIA_UNREADABLE: 'This file could not be read. Export it again, then upload it.',
    INSTAGRAM_FEED_SINGLE_VIDEO:
      'A single video is a Reel on Instagram. Switch to Reels, or add another photo or video.',
    INSTAGRAM_REEL_VIDEO_REQUIRED: 'A Reel needs exactly one video.',
    INSTAGRAM_STORY_SINGLE_MEDIA: 'A story needs exactly one photo or video.',
    INSTAGRAM_CAROUSEL_SIZE: 'An Instagram carousel takes 2 to 10 items.',
    INSTAGRAM_CAPTION_TOO_LONG: 'An Instagram caption takes up to 2,200 characters.',
    INSTAGRAM_TOO_MANY_HASHTAGS: 'An Instagram caption takes up to 30 hashtags.',
    INSTAGRAM_TOO_MANY_MENTIONS: 'An Instagram caption takes up to 20 @ mentions.',
    INSTAGRAM_IMAGE_TOO_LARGE: 'The photo is over 8 MB.',
    INSTAGRAM_IMAGE_FORMAT: 'Instagram does not accept this photo.',
    INSTAGRAM_ASPECT_RATIO:
      'Instagram takes feed photos from 4:5 portrait to 1.91:1 landscape. Crop the photo.',
    INSTAGRAM_VIDEO_TOO_LARGE: 'The video is larger than Instagram allows.',
    INSTAGRAM_VIDEO_DURATION:
      'The video is too short or too long. Reels and videos in a carousel take 3 seconds to 15 minutes; stories take 3 to 60 seconds.',
    INSTAGRAM_VIDEO_TOO_WIDE: 'The video is wider than 1920 pixels. Export it at 1080p.',
    INSTAGRAM_VIDEO_FRAME_RATE: 'Instagram takes videos of 23 to 60 frames per second.',
    INSTAGRAM_VIDEO_BITRATE: 'The video bitrate is over 25 Mbps. Export it with a lower one.',
    INSTAGRAM_VIDEO_FORMAT: 'Instagram does not accept this video. Export it as MP4 with H.264.',
    INSTAGRAM_AUDIO_FORMAT:
      'Instagram does not accept this video’s audio. Export it as AAC, up to 48 kHz.',
    INSTAGRAM_COVER_INVALID: 'Instagram does not accept this cover. Choose another.',
    INSTAGRAM_SYNC_RECENTLY_REQUESTED: 'A refresh was just requested. Try again in a few minutes.',
    INSTAGRAM_SYNC_FAILED: 'Instagram data could not be synced.',
  },
} as const
