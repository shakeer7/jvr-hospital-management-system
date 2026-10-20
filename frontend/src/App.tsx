import React from 'react';
import { HashRouter, BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { AppLayout } from './components/layout/AppLayout';

import { SetupWizardPage } from './pages/SetupWizardPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PatientsPage } from './pages/PatientsPage';
import { OpdPage } from './pages/OpdPage';
import { IpdPage } from './pages/IpdPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { PharmacyPage } from './pages/PharmacyPage';
import { LabPage } from './pages/LabPage';
import { BillingPage } from './pages/BillingPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

// Use HashRouter in Electron (file:// protocol) so client-side routing works.
// BrowserRouter is used for standard web/LAN access.
const isElectron =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    (window as any).electronDesktop?.isElectron === true);

const Router = isElectron ? HashRouter : BrowserRouter;

export const App: React.FC = () => {
  return (
    <Router>
      <HospitalProvider>
        <AuthProvider>
          <Routes>
            {/* Setup Wizard Route */}
            <Route path="/setup" element={<SetupWizardPage />} />

            {/* Login Route */}
            <Route path="/login" element={<LoginPage />} />

            {/* Authenticated Hospital Shell */}
            <Route path="/" element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="patients" element={<PatientsPage />} />
              <Route path="opd" element={<OpdPage />} />
              <Route path="ipd" element={<IpdPage />} />
              <Route path="emergency" element={<EmergencyPage />} />
              <Route path="pharmacy" element={<PharmacyPage />} />
              <Route path="lab" element={<LabPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="admin" element={<AdminSettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </HospitalProvider>
    </Router>
  );
};

export default App;
