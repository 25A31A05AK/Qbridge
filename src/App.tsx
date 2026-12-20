import { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Skeleton, ToastProvider } from './components/ui/Primitives';
import { AuthProvider } from './context/AuthContext';
import { HomePage } from './pages/HomePage';
import { ROUTES } from './routes';

const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const SignInPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.SignInPage })),
);
const SignUpPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.SignUpPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })),
);
const ChallengeDetailPage = lazy(() =>
  import('./pages/ChallengeDetailPage').then((m) => ({ default: m.ChallengeDetailPage })),
);
const ChallengesPage = lazy(() =>
  import('./pages/ChallengesPage').then((m) => ({ default: m.ChallengesPage })),
);
const CourseDetailPage = lazy(() =>
  import('./pages/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })),
);
const CoursesPage = lazy(() =>
  import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage })),
);
const LabPage = lazy(() =>
  import('./pages/LabPage').then((m) => ({ default: m.LabPage })),
);
const LessonPage = lazy(() =>
  import('./pages/LessonPage').then((m) => ({ default: m.LessonPage })),
);
const PagePlaceholder = lazy(() =>
  import('./pages/PagePlaceholder').then((m) => ({ default: m.PagePlaceholder })),
);
const PricingPage = lazy(() =>
  import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const ProgressPage = lazy(() =>
  import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-6" aria-busy="true">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell>
              <ErrorBoundary>
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Routes>
                    <Route path={ROUTES.home} element={<HomePage />} />
                    <Route path={ROUTES.courses} element={<CoursesPage />} />
                    <Route path={ROUTES.courseDetail} element={<CourseDetailPage />} />
                    <Route path={ROUTES.lesson} element={<LessonPage />} />
                    <Route path={ROUTES.lab} element={<LabPage />} />
                    <Route path={ROUTES.challenges} element={<ChallengesPage />} />
                    <Route path={ROUTES.challengeDetail} element={<ChallengeDetailPage />} />
                    <Route
                      path={ROUTES.progress}
                      element={
                        <ProtectedRoute>
                          <ProgressPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path={ROUTES.about} element={<AboutPage />} />
                    <Route path={ROUTES.signIn} element={<SignInPage />} />
                    <Route path={ROUTES.signUp} element={<SignUpPage />} />
                    <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
                    <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
                    <Route
                      path={ROUTES.profile}
                      element={
                        <ProtectedRoute>
                          <ProfilePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.settings}
                      element={
                        <ProtectedRoute>
                          <SettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path={ROUTES.pricing} element={<PricingPage />} />
                    <Route
                      path="*"
                      element={
                        <PagePlaceholder
                          badge="404"
                          title="Page Not Found"
                          description="The requested route does not exist in QBridge."
                          phaseNote="Return to Home or launch the Lab."
                        />
                      }
                    />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </AppShell>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
