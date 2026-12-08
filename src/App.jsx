import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import Splash from './components/Splash';
import ProtectedRoute from './components/ProtectedRoute';

const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Services = lazy(() => import('./pages/Services'));
const Contact = lazy(() => import('./pages/Contact'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Admin = lazy(() => import('./pages/Admin'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const BookNow = lazy(() => import('./pages/BookNow'));
const Employee = lazy(() => import('./pages/Employee'));
const Rider = lazy(() => import('./pages/Rider'));
const Logout = lazy(() => import('./pages/Logout'));
const Testimonials = lazy(() => import('./pages/Testimonials'));

class PageLoadBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Unable to load the requested page:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" style={{ padding: '2rem', textAlign: 'center' }}>
          <p>We could not load this page. Check your connection and try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Retry</button>
        </div>
      );
    }

    return this.props.children;
  }
}

const pageMetadata = {
  '/': {
    title: 'Run My Errand | Dependable Assistance in Ghana',
    description: 'Personal errands, corporate support, property coordination and on-ground assistance in Ghana, for clients locally and abroad.'
  },
  '/about': {
    title: 'About Run My Errand | RME Ghana',
    description: 'Learn about Run My Errand, our story, mission, vision and values.'
  },
  '/services': {
    title: 'Our Services | Run My Errand Ghana',
    description: 'Explore personal errand, corporate, property, project, documentation and diaspora support services in Ghana.'
  },
  '/contact': {
    title: 'Contact Run My Errand | Request a Service',
    description: 'Contact Run My Errand about personal errands, corporate support, property coordination and assistance in Ghana.'
  },
  '/privacy': {
    title: 'Privacy Policy | Run My Errand',
    description: 'Read the Run My Errand privacy policy and information about personal data.'
  },
  '/terms': {
    title: 'Terms of Service | Run My Errand',
    description: 'Read the Run My Errand terms of service.'
  },
  '/testimonials': {
    title: 'Share Your Experience | Run My Errand',
    description: 'Share approved feedback about your experience with Run My Errand.'
  }
};

const NavigateToHome = () => <Navigate to="/" replace />;

const AppContent = ({ splashComplete }) => {
  const location = useLocation();
  const { currentUser } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => window.matchMedia('(max-width: 767px)').matches
  );
  const isPortal = ['/admin', '/employee', '/rider', '/dashboard', '/logout'].includes(location.pathname);
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';
  const isHeaderlessPage = isPortal || isAuthPage || location.pathname === '/book-now';

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateViewport = event => setIsMobileViewport(event.matches);
    setIsMobileViewport(mediaQuery.matches);
    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const timer = window.setTimeout(() => {
        document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 100);
      return () => window.clearTimeout(timer);
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const metadata = pageMetadata[location.pathname] || {
      title: 'Run My Errand | Dependable Assistance in Ghana',
      description: 'Run My Errand provides practical service and on-ground coordination in Ghana.'
    };
    document.title = metadata.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', metadata.description);
  }, [location.pathname]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {!isHeaderlessPage && <Header />}
      <main style={{ flex: 1 }}>
        <motion.div
          key={location.pathname}
          initial={shouldReduceMotion
            ? false
            : isAuthPage
              ? { opacity: 0 }
              : { opacity: 0, y: 14 }}
          animate={isAuthPage ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{
            duration: shouldReduceMotion ? 0 : isAuthPage ? 0.3 : 0.55,
            ease: [0.25, 0.1, 0.25, 1]
          }}
        >
          <PageLoadBoundary key={location.pathname}>
            <Suspense fallback={<div role="status" style={{ minHeight: '40vh', display: 'grid', placeItems: 'center' }}>Loading page…</div>}>
              <Routes>
                <Route
                  path="/"
                  element={isMobileViewport && splashComplete
                    ? <Navigate to={currentUser ? '/dashboard' : '/login'} replace />
                    : <Home />}
                />
                <Route path="/about" element={<About />} />
                <Route path="/services" element={<Services />} />
                <Route path="/foundation" element={<Navigate to="/about#rme-foundation" replace />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/logout" element={<Logout />} />
                <Route path="/book-now" element={<BookNow />} />

                {/* Protected portal routes */}
                <Route path="/dashboard" element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } />
                <Route path="/admin" element={
                  <ProtectedRoute adminOnly={true}>
                    <Admin />
                  </ProtectedRoute>
                } />
                <Route path="/employee" element={
                  <ProtectedRoute employeeOnly={true}>
                    <Employee />
                  </ProtectedRoute>
                } />
                <Route path="/rider" element={
                  <ProtectedRoute riderOnly={true}>
                    <Rider />
                  </ProtectedRoute>
                } />

                {/* Legal and public pages */}
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/testimonials" element={<Testimonials />} />
                <Route path="*" element={<NavigateToHome />} />
              </Routes>
            </Suspense>
          </PageLoadBoundary>
        </motion.div>
      </main>
      {!isPortal && !isAuthPage && <Footer />}
    </div>
  );
};

export default function App() {
  const [splashComplete, setSplashComplete] = useState(false);
  const handleSplashComplete = useCallback(() => setSplashComplete(true), []);

  return (
    <AuthProvider>
      <Router>
        <AppContent splashComplete={splashComplete} />
        {!splashComplete && <Splash onComplete={handleSplashComplete} />}
      </Router>
    </AuthProvider>
  );
}
