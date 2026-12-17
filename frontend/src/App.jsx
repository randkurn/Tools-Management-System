import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.jsx';
import { AppShell } from './components/AppShell.jsx';
import { Spinner } from './components/ui.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ToolsPage from './pages/ToolsPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import BorrowPage from './pages/management/BorrowPage.jsx';
import ReturnPage from './pages/management/ReturnPage.jsx';
import OverduePage from './pages/management/OverduePage.jsx';
import LostPage from './pages/management/LostPage.jsx';
import QrPage from './pages/management/QrPage.jsx';
import ReportsPage from './pages/management/ReportsPage.jsx';
import NotificationsPage from './pages/management/NotificationsPage.jsx';
import ProfilePage from './pages/management/ProfilePage.jsx';
import StaffPage from './pages/management/StaffPage.jsx';
import SettingsPage from './pages/management/SettingsPage.jsx';
import AuditPage from './pages/management/AuditPage.jsx';
import EmailPage from './pages/management/EmailPage.jsx';
import PhotoStoragePage from './pages/management/PhotoStoragePage.jsx';
import NotFound from './pages/NotFound.jsx';

function ToLogin() {
  const loc = useLocation();
  return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
}
function RequireAdmin({ children }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <NotFound forbidden />;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Menyiapkan" />;
  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<ToLogin />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<AppShell />}>
        <Route path="/" element={<HomePage embedded />} />
        <Route path="/tools" element={<ToolsPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/management" element={<Navigate to="/management/borrow" replace />} />
        <Route path="/management/borrow" element={<BorrowPage />} />
        <Route path="/management/return" element={<ReturnPage />} />
        <Route path="/management/overdue" element={<OverduePage />} />
        <Route path="/management/lost" element={<LostPage />} />
        <Route path="/management/qr" element={<QrPage />} />
        <Route path="/management/reports" element={<ReportsPage />} />
        <Route path="/management/notifications" element={<NotificationsPage />} />
        <Route path="/management/profile" element={<ProfilePage />} />
        <Route path="/management/staff" element={<RequireAdmin><StaffPage /></RequireAdmin>} />
        <Route path="/management/settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />
        <Route path="/management/audit" element={<RequireAdmin><AuditPage /></RequireAdmin>} />
        <Route path="/management/email" element={<RequireAdmin><EmailPage /></RequireAdmin>} />
        <Route path="/management/photo-storage" element={<RequireAdmin><PhotoStoragePage /></RequireAdmin>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
