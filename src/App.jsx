import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import Splash from './components/Splash';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import BookNow from './pages/BookNow';
import Employee from './pages/Employee';
import Rider from './pages/Rider';
import Logout from './pages/Logout';
import Testimonials from './pages/Testimonials';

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

            {/* Protected Client Dashboard */}
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />

            {/* Protected Admin CMS Dashboard */}
            <Route path="/admin" element={
              <ProtectedRoute adminOnly={true}>
                <Admin />
              </ProtectedRoute>
            } />

            {/* Protected Employee Operations Portal */}
            <Route path="/employee" element={
              <ProtectedRoute employeeOnly={true}>
                <Employee />
              </ProtectedRoute>
            } />

            {/* Protected Rider Operations Portal */}
            <Route path="/rider" element={
              <ProtectedRoute riderOnly={true}>
                <Rider />
              </ProtectedRoute>
            } />

            {/* Legal Pages */}
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/testimonials" element={<Testimonials />} />
            <Route path="*" element={<NavigateToHome />} />
          </Routes>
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
