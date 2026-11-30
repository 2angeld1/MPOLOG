import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminFormsPage } from './pages/AdminFormsPage';
import { FormBuilderPage } from './pages/FormBuilderPage';
import { FormSubmissionsPage } from './pages/FormSubmissionsPage';
import { PublicFormPage } from './pages/PublicFormPage';
import { QrValidatePage } from './pages/QrValidatePage';
import { TicketResultPage } from './pages/TicketResultPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-center" />
        <Routes>
          {/* Rutas públicas */}
          <Route path="/f/:slug" element={<PublicFormPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Rutas administrativas */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AdminFormsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/nuevo"
            element={
              <ProtectedRoute>
                <FormBuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/editar/:id"
            element={
              <ProtectedRoute>
                <FormBuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/formularios/:id/registros"
            element={
              <ProtectedRoute>
                <FormSubmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/escaner"
            element={
              <ProtectedRoute>
                <QrValidatePage />
              </ProtectedRoute>
            }
          />
          <Route path="/validar/:codigo" element={<TicketResultPage />} />
          <Route path="/resultado/:codigo" element={<TicketResultPage />} />
          <Route path="/pase/:codigo" element={<TicketResultPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
