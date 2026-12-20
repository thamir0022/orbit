export const API_ROUTES = {
  BILLING: { OVERVIEW: '/billing/overview' },
  SPRINTS: {
    BASE: '/sprints',
    BY_ID: (id: string) => `/sprints/${encodeURIComponent(id)}`,
    BY_NUMBER: (number: number) => `/sprints/by-number/${number}`,
    STORIES: (id: string) => `/sprints/${encodeURIComponent(id)}/stories`,
    SUMMARY: (id: string) => `/sprints/${encodeURIComponent(id)}/summary`,
  },
  WORK_ITEMS: {
    BY_KEY: (key: string) => `/work-items/${encodeURIComponent(key)}`,
  },
  AUTH: {
    SIGN_IN: '/auth/sign-in',
    SIGN_UP_INITIATE: '/auth/sign-up/initiate',
    SIGN_UP_OTP_RESEND: '/auth/sign-up/resend',
    SIGN_UP_VERIFY: '/auth/sign-up/verify',
    SIGN_UP_DETAILS: '/auth/sign-up/details',
    SIGN_UP_COMPLETE: '/auth/sign-up/complete',
    COMPLETE_REGISTRATION: '/auth/complete-registration',
    RESET_PASSWORD_REQUEST: '/auth/password-reset/request',
    RESET_PASSWORD_VERIFY: '/auth/password-reset/verify',
    RESET_PASSWORD_CONFIRM: '/auth/password-reset/confirm',
    RESET_PASSWORD_RESEND: '/auth/password-reset/resend',
    CHANGE_PASSWORD: '/auth/password',
    EXCHANGE: '/auth/refresh',
    SIGN_OUT: '/auth/sign-out',

    SESSIONS: {
      ACTIVE: '/auth/sessions',
      REVOKE: (publicId: string) => `/auth/sessions/${publicId}`,
    },
  },
  USERS: {
    ME: '/users/me',
    UPDATE_PROFILE: '/users',
  },
  WORKSPACES: {
    OVERVIEW: '/workspaces/overview',
    PERMISSIONS: {
      ALL: '/workspaces/permissions',
    },
    CREATE: '/workspaces',
    ALL: '/workspaces',
    MEMBERS: {
      SUMMARIES: '/workspaces/members/summary',
      ALL: (query: string) => `/workspaces/members${query}`,
      UPDATE: (id: string) => `/workspaces/members/${id}`,
      REMOVE: (id: string) => `/workspaces/members/${id}/remove`,
    },
    ROLES: {
      ROLE: (id: string) => `/workspaces/roles/${id}`,
      ALL: '/workspaces/roles/',
      CREATE: '/workspaces/roles/',
      UPDATE: (id: string) => `/workspaces/roles/${id}`,
      DELETE: (id: string) => `/workspaces/roles/${id}`,
    },
    ACTIVE: '/workspaces/active',
    UPDATE_WORKSPACE: '/workspaces',
    GET_ROLES: '/workspaces/roles/', // Need to remove
    CREATE_INVITATION: '/workspaces/invite/',
    GET_ALL_INVITATION: '/workspaces/invitation/',
    GET_INVITATION: (token: string) => `/workspaces/invite/${token}`,
    ACCEPT_INVITATION: (token: string) => `/workspaces/invite/${token}/accept`,
    DECLINE_INVITATION: (token: string) =>
      `/workspaces/invite/${token}/decline`,
  },

  PROJECTS: {
    LIST: `/projects`,
    BY_KEY: (key: string) => `/projects/${encodeURIComponent(key)}`,
  },

  DOCUMENTS: {
    BASE: '/documents',
    BY_ID: (id: string) => `/documents/${encodeURIComponent(id)}`,
  },
  TEAMS: {
    BASE: '/teams',
    BY_KEY: (key: string) => `/teams/${encodeURIComponent(key)}`,
    MEMBERS: (key: string) => `/teams/${encodeURIComponent(key)}/members`,
    MEMBER: (key: string, memberId: string) =>
      `/teams/${encodeURIComponent(key)}/members/${encodeURIComponent(memberId)}`,
    STORIES: (key: string) => `/teams/${encodeURIComponent(key)}/stories`,
  },
  NOTIFICATIONS: {
    BASE: '/notifications',
    UNREAD_COUNT: '/notifications/unread-count',
    READ_ALL: '/notifications/read-all',

    READ: (id: string) => `/notifications/${encodeURIComponent(id)}/read`,

    UNREAD: (id: string) => `/notifications/${encodeURIComponent(id)}/unread`,

    DELETE: (id: string) => `/notifications/${encodeURIComponent(id)}`,
  },
  FILES: {
    UPLOADS: '/files/uploads',
    ATTACHMENTS: '/files/attachments',
  },
  COMMENTS: {
    BASE: '/comments',
    BY_ID: (id: string) => `/comments/${encodeURIComponent(id)}`,
    REPLIES: (id: string) => `/comments/${encodeURIComponent(id)}/replies`,
  },
} as const

// Export types for your routes
export type ApiRoutes = typeof API_ROUTES
