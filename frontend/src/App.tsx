import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { SavedJobsPage } from './pages/SavedJobsPage';
import { AccessPage } from './pages/AccessPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { CompanyProfilePage } from './pages/CompanyProfilePage';
import { HelpPage, PrivacyPage, TermsPage } from './pages/InformationPages';
import { ReviewsPage, ReviewFormPage } from './pages/ReviewsPage';
import { InterviewsPage } from './pages/InterviewPages';
import { SalaryFormPage, SalariesPage, SalaryDetailPage } from './pages/SalaryPages';
import { NotFoundPage } from './pages/NotFoundPage';
import { AlertsPage } from './pages/AlertsPage';
import { ProfilePage } from './pages/ProfilePage';
import { MyReviewsPage } from './pages/MyReviewsPage';
import { ForEmployersPage } from './pages/ForEmployersPage';
import { CompanyDashboardPage } from './pages/CompanyDashboardPage';
import { ModerationPage } from './pages/ModerationPage';
import { SavedJobsProvider } from './context/SavedJobsContext';
import { ApplicationsProvider } from './context/ApplicationsContext';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/useAuth';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { account, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="min-h-[50vh] px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando sesión…</div>;
  }

  if (!account) {
    const returnUrl = `${location.pathname}${location.search}`;
    return <Navigate to={`/acceso?returnUrl=${encodeURIComponent(returnUrl)}`} replace />;
  }

  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AppLayout() {
  const isAccessPage = useLocation().pathname === '/acceso';

  return (
    <div className={`min-h-screen flex flex-col text-ink ${isAccessPage ? 'bg-field' : 'bg-white'}`}>
      {!isAccessPage && <Navbar />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/empleos" element={<JobsPage />} />
          <Route path="/guardados" element={<RequireAuth><SavedJobsPage /></RequireAuth>} />
          <Route path="/alertas" element={<AlertsPage />} />
          <Route path="/empresas" element={<CompaniesPage />} />
          <Route path="/empresas/:slug" element={<CompanyProfilePage />} />
          <Route path="/empresas/:slug/resenas" element={<ReviewsPage />} />
          <Route path="/empresas/:slug/resenas/nueva" element={<ReviewFormPage />} />
          <Route path="/empresas/:slug/entrevistas" element={<InterviewsPage />} />
          <Route path="/sueldos" element={<SalariesPage />} />
          <Route path="/sueldos/agregar" element={<SalaryFormPage />} />
          <Route path="/sueldos/:puesto" element={<SalaryDetailPage />} />
          <Route path="/acceso" element={<AccessPage />} />
          <Route path="/perfil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/para-empresas" element={<ForEmployersPage />} />
          <Route path="/empresa/panel" element={<RequireAuth><CompanyDashboardPage /></RequireAuth>} />
          <Route path="/mis-resenas" element={<MyReviewsPage />} />
          <Route path="/moderacion" element={<RequireAuth><ModerationPage /></RequireAuth>} />
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path="/ayuda" element={<HelpPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SavedJobsProvider>
          <ApplicationsProvider>
            <ScrollToTop />
            <AppLayout />
          </ApplicationsProvider>
        </SavedJobsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
