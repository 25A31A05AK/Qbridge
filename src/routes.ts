export const ROUTES = {
  home: '/',
  courses: '/courses',
  courseDetail: '/courses/:courseId',
  lesson: '/courses/:courseId/lessons/:lessonId',
  lab: '/lab',
  challenges: '/challenges',
  challengeDetail: '/challenges/:challengeId',
  progress: '/progress',
  about: '/about',
  signIn: '/sign-in',
  signUp: '/sign-up',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  profile: '/profile',
  settings: '/settings',
  pricing: '/pricing',
} as const;

export const APP_NAV_ROUTES = [
  { label: 'Home', path: ROUTES.home },
  { label: 'Courses', path: ROUTES.courses },
  { label: 'Lab', path: ROUTES.lab },
  { label: 'Challenges', path: ROUTES.challenges },
  { label: 'Progress', path: ROUTES.progress },
  { label: 'About', path: ROUTES.about },
] as const;
