import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ConnectingScreen from './components/ConnectingScreen'
import ProtectedRoute from './components/ProtectedRoute'
import AuthProvider from './context/AuthProvider'
import ToastProvider from './context/ToastProvider'
import { useAuth } from './hooks/useAuth'
import AppLayout from './layouts/AppLayout'
import PortalLayout from './layouts/PortalLayout'
import Login from './pages/auth/Login'
import SystemStatus from './pages/SystemStatus'

const CrmDashboard = lazy(() => import('./pages/crm/Dashboard'))
const Businesses = lazy(() => import('./pages/crm/Businesses'))
const BusinessDetails = lazy(() => import('./pages/crm/BusinessDetails'))
const BusinessImport = lazy(() => import('./pages/crm/BusinessImport'))
const BusinessForm = lazy(() => import('./pages/crm/BusinessForm'))
const Leads = lazy(() => import('./pages/crm/Leads'))
const Activities = lazy(() => import('./pages/crm/Activities'))
const Tasks = lazy(() => import('./pages/crm/Tasks'))
const Grants = lazy(() => import('./pages/crm/Grants'))
const GrantDetails = lazy(() => import('./pages/crm/GrantDetails'))
const Applications = lazy(() => import('./pages/crm/Applications'))
const ApplicationDetails = lazy(() => import('./pages/crm/ApplicationDetails'))
const Projects = lazy(() => import('./pages/crm/Projects'))
const ProjectDetails = lazy(() => import('./pages/crm/ProjectDetails'))
const Referrals = lazy(() => import('./pages/crm/Referrals'))
const ReferralDetails = lazy(() => import('./pages/crm/ReferralDetails'))
const Partners = lazy(() => import('./pages/crm/Partners'))
const PartnerDetails = lazy(() => import('./pages/crm/PartnerDetails'))
const Commissions = lazy(() => import('./pages/crm/Commissions'))
const Reports = lazy(() => import('./pages/crm/Reports'))
const Accounts = lazy(() => import('./pages/crm/Accounts'))
const Documents = lazy(() => import('./pages/shared/Documents'))
const ServiceRequests = lazy(() => import('./pages/shared/ServiceRequests'))
const ServiceRequestDetails = lazy(() => import('./pages/shared/ServiceRequestDetails'))
const ClientDashboard = lazy(() => import('./pages/client/ClientDashboard'))
const MyBusiness = lazy(() => import('./pages/client/MyBusiness'))
const MyProjects = lazy(() => import('./pages/client/MyProjects'))
const MyProjectDetails = lazy(() => import('./pages/client/MyProjectDetails'))
const AvailableGrants = lazy(() => import('./pages/client/AvailableGrants'))
const AvailableGrantDetails = lazy(() => import('./pages/client/AvailableGrantDetails'))
const MyApplications = lazy(() => import('./pages/client/MyApplications'))
const MyApplicationDetails = lazy(() => import('./pages/client/MyApplicationDetails'))
const Notifications = lazy(() => import('./pages/client/Notifications'))
const MyProfile = lazy(() => import('./pages/client/MyProfile'))
const PartnerDashboard = lazy(() => import('./pages/partner/PartnerDashboard'))
const MyReferralCode = lazy(() => import('./pages/partner/MyReferralCode'))
const MyReferrals = lazy(() => import('./pages/partner/MyReferrals'))
const MyReferralDetails = lazy(() => import('./pages/partner/MyReferralDetails'))
const MyCommissions = lazy(() => import('./pages/partner/MyCommissions'))
const PartnerProfile = lazy(() => import('./pages/partner/PartnerProfile'))

function ServerConnection() {
  const { loading, timedOut, checkSession } = useAuth()
  return <ConnectingScreen waiting={loading} failed={timedOut} onRetry={checkSession} />
}

function AppRoutes() {
  const { loading } = useAuth()

  // ConnectingScreen covers the page meanwhile.
  if (loading) return null

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/status" element={<SystemStatus />} />
      </Route>

      <Route element={<ProtectedRoute roles={['admin', 'employee']} />}>
        <Route element={<PortalLayout />}>
          <Route path="/crm" element={<CrmDashboard />} />
          <Route path="/crm/businesses" element={<Businesses />} />
          <Route path="/crm/businesses/new" element={<BusinessForm key="new" />} />
          <Route path="/crm/businesses/import" element={<BusinessImport />} />
          <Route path="/crm/businesses/:id" element={<BusinessDetails />} />
          <Route path="/crm/businesses/:id/edit" element={<BusinessForm key="edit" />} />
          <Route path="/crm/leads" element={<Leads />} />
          <Route path="/crm/activities" element={<Activities />} />
          <Route path="/crm/tasks" element={<Tasks />} />
          <Route path="/crm/grants" element={<Grants />} />
          <Route path="/crm/grants/:id" element={<GrantDetails />} />
          <Route path="/crm/applications" element={<Applications />} />
          <Route path="/crm/applications/:id" element={<ApplicationDetails />} />
          <Route path="/crm/projects" element={<Projects />} />
          <Route path="/crm/projects/:id" element={<ProjectDetails />} />
          <Route path="/crm/documents" element={<Documents />} />
          <Route path="/crm/service-requests" element={<ServiceRequests />} />
          <Route path="/crm/service-requests/:id" element={<ServiceRequestDetails />} />
          <Route path="/crm/referrals" element={<Referrals />} />
          <Route path="/crm/referrals/:id" element={<ReferralDetails />} />
          <Route path="/crm/reports" element={<Reports />} />
          <Route path="/crm/notifications" element={<Notifications />} />
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/crm/partners" element={<Partners />} />
            <Route path="/crm/partners/:id" element={<PartnerDetails />} />
            <Route path="/crm/commissions" element={<Commissions />} />
            <Route path="/crm/accounts" element={<Accounts />} />
          </Route>
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['client']} />}>
        <Route element={<PortalLayout />}>
          <Route path="/client" element={<ClientDashboard />} />
          <Route path="/client/business" element={<MyBusiness />} />
          <Route path="/client/projects" element={<MyProjects />} />
          <Route path="/client/projects/:id" element={<MyProjectDetails />} />
          <Route path="/client/grants" element={<AvailableGrants />} />
          <Route path="/client/grants/:id" element={<AvailableGrantDetails />} />
          <Route path="/client/applications" element={<MyApplications />} />
          <Route path="/client/applications/:id" element={<MyApplicationDetails />} />
          <Route path="/client/documents" element={<Documents />} />
          <Route path="/client/service-requests" element={<ServiceRequests />} />
          <Route path="/client/service-requests/:id" element={<ServiceRequestDetails />} />
          <Route path="/client/notifications" element={<Notifications />} />
          <Route path="/client/profile" element={<MyProfile />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['partner']} />}>
        <Route element={<PortalLayout />}>
          <Route path="/partner" element={<PartnerDashboard />} />
          <Route path="/partner/code" element={<MyReferralCode />} />
          <Route path="/partner/referrals" element={<MyReferrals />} />
          <Route path="/partner/referrals/:id" element={<MyReferralDetails />} />
          <Route path="/partner/commissions" element={<MyCommissions />} />
          <Route path="/partner/profile" element={<PartnerProfile />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <ServerConnection />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
