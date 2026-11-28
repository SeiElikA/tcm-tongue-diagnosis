import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { useAuth } from './lib/auth'
import { AppShell, RequireAuth, Splash } from './layouts/AppShell'
import { LoginPage } from './pages/auth/LoginPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { SignupDonePage } from './pages/auth/SignupDonePage'
import { SignupPage } from './pages/auth/SignupPage'
import { CapturePage } from './pages/capture/CapturePage'
import { DiagnosisPage } from './pages/diagnosis/DiagnosisPage'
import { GalleryPage } from './pages/gallery/GalleryPage'
import { PatientRoute, PatientsLayout } from './pages/patients/PatientsLayout'
import { ComparePage } from './pages/record/ComparePage'
import { RecordPage } from './pages/record/RecordPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { NewVisitPage } from './pages/today/NewVisitPage'
import { TodayLayout } from './pages/today/TodayLayout'
import { TodayVisitRoute } from './pages/today/TodayVisitRoute'

/** 已登入時不需要再看到登入相關頁面 */
function PublicOnly({ children }: { children: ReactNode }) {
  const { account, ready } = useAuth()
  if (!ready) return <Splash />
  if (account) return <Navigate to="/today" replace />
  return <>{children}</>
}

export const router = createBrowserRouter([
  { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
  { path: '/signup', element: <PublicOnly><SignupPage /></PublicOnly> },
  { path: '/signup/done', element: <SignupDonePage /> },
  { path: '/reset-password', element: <PublicOnly><ResetPasswordPage /></PublicOnly> },
  { path: '/visits/:visitId/capture', element: <RequireAuth><CapturePage /></RequireAuth> },
  { path: '/visits/:visitId/diagnosis', element: <RequireAuth><DiagnosisPage /></RequireAuth> },
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      {
        path: 'today',
        element: <TodayLayout />,
        children: [
          { path: 'new', element: <NewVisitPage /> },
          { path: ':visitId', element: <TodayVisitRoute /> },
        ],
      },
      {
        path: 'patients',
        element: <PatientsLayout />,
        children: [{ path: ':patientId', element: <PatientRoute /> }],
      },
      { path: 'records', element: <GalleryPage /> },
      { path: 'records/:visitId', element: <RecordPage /> },
      { path: 'records/:visitId/compare', element: <ComparePage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
