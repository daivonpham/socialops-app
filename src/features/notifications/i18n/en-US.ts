export const notificationsEnUS = {
  title: 'Notifications',
  trigger: 'Notifications',
  triggerWithCount: 'Notifications ({{count}} unread)',
  newCount: '{{count}} new',
  markAllRead: 'Mark all as read',
  tabs: { label: 'Show', all: 'All', action: 'To do' },
  groups: { today: 'Today', yesterday: 'Yesterday', earlier: 'Earlier' },
  empty: 'You are all caught up.',
  emptyAction: 'Nothing waits on you.',
  loadError: 'Notifications could not be loaded.',
  retry: 'Try again',
  loadMore: 'Show older',
  unread: 'Unread',
  actions: {
    review: 'Review',
    openPost: 'Open post',
    choose: 'Choose',
    renew: 'Renew',
    reconnect: 'Reconnect',
    reconnected: 'Reconnected.',
    reconnectError: 'Could not reconnect. Try again from the account manager.',
  },
  roles: {
    owner: 'Owner',
    full_access: 'Full access',
    admin: 'Admin',
    editor: 'Editor',
    viewer: 'Viewer',
  },
  types: {
    other: { title: 'New notification', body: 'Reload the page to see the details.' },
    approval: {
      requested: { title: 'Post waiting for review', body: '{{actor}}: “{{caption}}”' },
      requested_untitled: {
        title: 'Post waiting for review',
        body: '{{actor}} sent a post without a caption.',
      },
      approved: { title: 'Post approved', body: '{{actor}} approved “{{caption}}”.' },
      approved_untitled: {
        title: 'Post approved',
        body: '{{actor}} approved your post without a caption.',
      },
      rejected: { title: 'Post rejected', body: '{{actor}} rejected “{{caption}}”.' },
      rejected_untitled: {
        title: 'Post rejected',
        body: '{{actor}} rejected your post without a caption.',
      },
    },
    publish: {
      failed: { title: 'Post failed', body: '{{account}}: “{{caption}}”' },
      failed_untitled: { title: 'Post failed', body: 'Not posted to {{account}}.' },
      unknown: { title: 'Post may not have gone out', body: '{{account}}: “{{caption}}”' },
      unknown_untitled: {
        title: 'Post may not have gone out',
        body: 'Check whether it reached {{account}}.',
      },
    },
    channel: {
      expiring: { title: '{{network}} login about to expire', body: '{{channels}}' },
      expiring_more: {
        title: '{{network}} login about to expire',
        body: '{{channels}} and {{count}} more',
      },
      reconnect: { title: '{{network}} needs reconnecting', body: '{{channels}}' },
      reconnect_more: {
        title: '{{network}} needs reconnecting',
        body: '{{channels}} and {{count}} more',
      },
      permission: {
        title: '{{network}} permission missing',
        body: '{{channels}}: reconnect and grant every permission.',
      },
      permission_more: {
        title: '{{network}} permission missing',
        body: '{{channels}} and {{count}} more: reconnect and grant every permission.',
      },
      removed: {
        title: 'Removed on {{network}}',
        body: '{{channels}} removed SocialOps and was disconnected.',
      },
      removed_more: {
        title: 'Removed on {{network}}',
        body: '{{channels}} and {{count}} more removed SocialOps and were disconnected.',
      },
    },
    member: {
      invited: { title: 'Workspace invitation', body: '{{actor}} invited you to {{workspace}}.' },
      joined: { title: 'New member', body: '{{actor}} joined {{workspace}}.' },
      role_changed: { title: 'Role changed', body: '{{actor}} made you {{role}}.' },
    },
    ai: {
      succeeded: { title: 'AI finished a post', body: 'Your suggestion for {{brand}} is ready.' },
      replied: { title: 'AI answered', body: 'In your chat for {{brand}}.' },
      failed: { title: 'AI could not make the post', body: 'Open the chat to try again.' },
    },
    plan: {
      changed: {
        title: 'You are now on the {{plan}} plan',
        body: 'See its limits and your usage.',
      },
      over_limit: {
        title: 'Over the limits of the {{plan}} plan',
        body: 'Choose what to keep before {{deadline, datetime}}.',
      },
      over_limit_reminder: {
        title: 'Little time left to choose what to keep',
        body: 'After {{deadline, datetime}}, what is over the {{plan}} plan is locked.',
      },
      locked: {
        title: 'Some items are now locked',
        body: 'Over the {{plan}} plan. Nothing was deleted.',
      },
      expiring: {
        title: 'Your {{plan}} plan ends soon',
        body: 'It runs until {{until, datetime}}. Renewing adds on to it, so no day is lost.',
      },
      expired: {
        title: 'Your {{plan}} plan has ended',
        body: 'You are on the {{next}} plan. Nothing was deleted.',
      },
    },
    payment: {
      applied: {
        title: 'Your {{plan}} plan is ready',
        body: 'Payment received. It runs until {{until, datetime}}.',
      },
      review: {
        title: 'We are checking your payment',
        body: 'We received money for order {{code}}. Please do not pay again.',
      },
      refunded: { title: 'Refunded', body: 'Order {{code}}: we sent {{amount}} back.' },
    },
    credits: {
      low: { title: 'Credits running low', body: '{{used}} of {{limit}} used.' },
      out: {
        title: 'Out of Credits',
        body: 'All {{limit}} used; new AI requests wait until they renew.',
      },
    },
  },
}
