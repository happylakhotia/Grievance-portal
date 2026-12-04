import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingOverlay } from './components/LoadingOverlay';
import { AppProvider } from './context/AppContext';
import { useApp } from './context/useApp';
import AdminPage from './pages/AdminPage';
import ContractorDashboard from './pages/ContractorDashboard';
import GrievanceDetailsContractor from './pages/GrievanceDetailsContractor';
import HelpPage from './pages/HelpPage';
import LoginPage from './pages/LoginPage';
import NotificationsPage from './pages/NotificationsPage';
import OfficerDashboard from './pages/OfficerDashboard';
import OfficerGrievanceReview from './pages/OfficerGrievanceReview';
import RaiseGrievancePage from './pages/RaiseGrievancePage';
import ReportsPage from './pages/ReportsPage';

function RequireAuth({ children }) {
  const { currentUser, loadingSession } = useApp();
  if (loadingSession) {
    return (
      <div className="min-h-screen bg-background">
        <LoadingOverlay label="Loading GrievanceHub workspace..." />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function HomeRedirect() {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role === 'contractor') return <Navigate to="/contractor" replace />;
  if (currentUser.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/officer" replace />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          {/* Contractor Routes */}
          <Route
            path="/contractor"
            element={
              <RequireAuth>
                <ContractorDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/contractor/grievances"
            element={
              <RequireAuth>
                <ContractorDashboard tableOnly />
              </RequireAuth>
            }
          />
          <Route
            path="/contractor/raise"
            element={
              <RequireAuth>
                <RaiseGrievancePage />
              </RequireAuth>
            }
          />
          <Route
            path="/contractor/grievances/:id"
            element={
              <RequireAuth>
                <GrievanceDetailsContractor />
              </RequireAuth>
            }
          />

          {/* Officer Routes */}
          <Route
            path="/officer"
            element={
              <RequireAuth>
                <OfficerDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/officer/assigned"
            element={
              <RequireAuth>
                <OfficerDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/officer/escalated"
            element={
              <RequireAuth>
                <OfficerDashboard filterMode="escalated" />
              </RequireAuth>
            }
          />
          <Route
            path="/officer/grievances/:id"
            element={
              <RequireAuth>
                <OfficerGrievanceReview />
              </RequireAuth>
            }
          />

          {/* Shared Routes */}
          <Route
            path="/notifications"
            element={
              <RequireAuth>
                <NotificationsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/reports"
            element={
              <RequireAuth>
                <ReportsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminPage />
              </RequireAuth>
            }
          />
          <Route
            path="/help"
            element={
              <RequireAuth>
                <HelpPage />
              </RequireAuth>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
