export const appEnUS = {
  document: {
    title: 'SocialOps',
  },
  navigation: {
    allPlatforms: 'All Platforms',
    overview: 'Overview',
    planning: 'Planning',
    reports: 'Reports',
    members: 'Members',
    profile: 'Profile',
    workspaces: 'Workspaces',
    plan: 'Current plan',
    invoices: 'Invoices',
  },
  sections: {
    summary: 'Overview',
    platforms: 'Platforms',
    account: 'Account',
    billing: 'Billing',
  },
  placeholder: {
    comingSoon: 'Coming soon',
    description: 'This is a placeholder screen — the {{title}} feature ships in a later task.',
  },
  accessDenied: {
    title: "You don't have access to this page",
    description:
      "Your role in the current brand doesn't include this area. Switch to another brand or ask a workspace admin.",
    workspaceDescription:
      "Your role in the current workspace doesn't include this area. Ask a workspace admin for access.",
    goToAllPlatforms: 'Go to All Platforms',
  },
  noBrand: {
    title: 'No brand selected',
    reportsDescription: 'Create or select a brand to view reports.',
  },
  sidebar: {
    collapse: 'Collapse sidebar',
    expand: 'Expand sidebar',
  },
  topbar: {
    loading: 'Working',
    openNavigation: 'Open navigation',
    home: 'SocialOps home',
    primaryNavigation: 'Primary navigation',
  },
  tour: {
    skip: 'Skip',
    replay: 'Show the app tour',
    stepLabel: 'Step {{current}} of {{total}}',
    finish: "Let's go",
    welcome: {
      title: 'Welcome to SocialOps',
      description: 'A quick look at what each part of the screen does.',
      points: {
        time: 'Under a minute',
        replay: 'Replay it any time from the account menu',
      },
    },
    menu: {
      title: 'Menu',
      description: 'Switch workspace and brand, and open every page of the app.',
    },
    workspace: {
      title: 'Workspace',
      description: "Your team's shared space. Click to switch or create a workspace.",
    },
    brand: {
      title: 'Brand',
      description: 'Every number you see belongs to the brand picked here.',
    },
    pages: {
      title: 'Two main pages',
      description: 'Each platform you pick in the sidebar has them.',
      points: {
        overview: "Overview: your channels' numbers",
        plan: 'Planning: write, review and schedule posts',
      },
    },
    notifications: {
      title: 'Notifications',
      description: 'Posts awaiting review, failed posts, expiring connections… all show up here.',
    },
    account: {
      title: 'Account',
      description: 'Profile, password, language and a way back to this tour.',
    },
    area: {
      title: 'Your account',
      description: 'Your profile, workspaces, plan and invoices are all in here.',
    },
    summary: {
      title: 'All platforms',
      description: 'Numbers from every channel together, for a quick comparison.',
    },
    platforms: {
      title: 'Each platform',
      description:
        'Connect accounts and work on Facebook, Instagram or TikTok alone. The number is how many channels are connected.',
    },
    manage: {
      title: 'Manage',
      description: 'You only see what your role can use.',
      points: {
        reports: 'Reports: view and export numbers',
        members: 'Members: invite people and set roles',
      },
    },
    collapse: {
      title: 'Collapse the sidebar',
      description: 'More room for content. Hover over it to open it for a moment.',
    },
    done: {
      title: "You're all set!",
      description: 'Start in three steps:',
      points: {
        platform: 'Pick a platform in the sidebar',
        connect: 'Connect a social account',
        plan: 'Plan your first post',
      },
    },
  },
  account: {
    menu: 'Account menu',
    back: 'Back to the app',
    profile: 'Personal profile',
    plan: 'My plan',
    changePassword: 'Change password',
    languageOption: 'Language: {{language}}',
    signOut: 'Sign out',
  },
  profile: {
    title: 'Personal profile',
    subtitle: 'Manage your personal information and account security.',
    tabsLabel: 'Profile sections',
    detailsTab: 'My details',
    passwordTab: 'Password',
    connectionsTab: 'Connections',
    connectionsTitle: 'Connected accounts',
    connectionsDescription:
      'Outside accounts SocialOps uses on your behalf, such as Google for report exports.',
    detailsTitle: 'Personal information',
    detailsDescription: 'Information associated with your SocialOps account.',
    name: 'Full name',
    email: 'Email address',
    language: 'Language',
    editAvatar: 'Change profile photo',
    avatarPreview: 'Preview profile photo',
    avatarHint: 'JPEG, PNG, or WebP. Maximum 5 MB.',
    avatarInvalid: 'Use a JPEG, PNG, or WebP image up to 5 MB.',
    avatarUploadError: 'The profile photo could not be updated. Please try again.',
    avatarUploadSuccess: 'Your profile photo has been updated.',
    saveError: 'Your information could not be saved. Please try again.',
    saveSuccess: 'Your personal information has been updated.',
    nameRequired: 'Enter your full name',
    nameMin: 'Full name must contain at least 2 characters',
    nameMax: 'Full name must not exceed 120 characters',
    cancel: 'Cancel',
    save: 'Save changes',
  },
  permissions: {
    manageChannels: 'Manage channels',
    publishContent: 'Publish content',
    approveContent: 'Approve content',
    publishDirect: 'Publish without approval',
    manageWorkspace: 'Manage workspace',
    viewAnalytics: 'View analytics',
    viewReports: 'View reports',
    manageReports: 'Manage reports',
    viewMembers: 'View members',
    manageMembers: 'Manage members',
    viewSettings: 'View settings',
  },
} as const

export type AppNavigationKey = `navigation.${keyof typeof appEnUS.navigation}`
