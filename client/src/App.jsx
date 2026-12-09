import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import { SplashLoader } from './components/Loading.jsx';
import Login from './pages/Login.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Home from './pages/Home.jsx';
import Enroll from './pages/Enroll.jsx';
import History from './pages/History.jsx';
import Offices from './pages/admin/Offices.jsx';
import Employees from './pages/admin/Employees/Employees.jsx';
import Reports from './pages/admin/Reports.jsx';
import Subsidiaries from './pages/admin/Subsidiaries.jsx';
import Overview from './pages/admin/Overview.jsx';

export default function App() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <SplashLoader />;
  if (!user) return <Login />;
  if (user.mustChangePassword) return <ChangePassword forced />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={isAdmin ? <Overview /> : <Navigate to="/clock" replace />} />
        <Route path="clock" element={<Home />} />
        <Route path="enroll" element={<Enroll />} />
        <Route path="history" element={<History />} />
        {isAdmin && (
          <>
            <Route path="reports" element={<Reports />} />
            <Route path="employees" element={<Employees />} />
            <Route path="offices" element={<Offices />} />
            {user.role === 'super_admin' && <Route path="subsidiaries" element={<Subsidiaries />} />}
          </>
        )}
        <Route path="password" element={<ChangePassword />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
