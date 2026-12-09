import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ClientTestimonials from '../components/ClientTestimonials';

const heroSlides = [
  '/images/hero/site-inspection-01.webp',
  '/images/hero/property-management-01.webp',
  '/images/hero/diaspora-support.webp',
  '/images/hero/grocery-assistance.png'
];

export default function Home() {
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (heroPaused || prefersReducedMotion) return undefined;

    const timeoutId = window.setTimeout(() => {
      setHeroSlideIndex((currentIndex) => (currentIndex + 1) % heroSlides.length);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [heroSlideIndex, heroPaused]);

  const showPreviousHeroSlide = () => {
    setHeroSlideIndex((currentIndex) => (currentIndex - 1 + heroSlides.length) % heroSlides.length);
  };

  const showNextHeroSlide = () => {
    setHeroSlideIndex((currentIndex) => (currentIndex + 1) % heroSlides.length);
  };

  const coreServices = [
    {
      title: 'Personal Errands & Lifestyle Support',
      description: 'We assist with everyday tasks, shopping, collections, deliveries and personal requests, giving you more time to focus on what matters.',
      icon: <><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 8h10M7 12h6"></path></>
    },
    {
      title: 'Corporate & Business Support',
      description: 'We provide administrative assistance, procurement coordination, vendor liaison and recurring operational support for businesses.',
      icon: <><rect x="2" y="7" width="20" height="14" rx="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></>
    },
    {
      title: 'Property & House Management',
      description: 'We help property owners coordinate inspections, maintenance, tenant communication and other property-related responsibilities.',
      icon: <><path d="m3 10 9-7 9 7"></path><path d="M5 9v12h14V9M9 21v-8h6v8"></path></>
    },
    {
      title: 'Site Inspection & Project Support',
      description: 'We coordinate site visits, progress checks, construction-related supervision support and reporting.',
      icon: <><path d="M3 3v18h18"></path><path d="m19 9-5 5-4-4-5 5"></path></>
    },
    {
      title: 'Documentation & Compliance Assistance',
      description: 'We assist with document collection, administrative follow-ups and coordination of documentation-related processes.',
      icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6M8 13h8M8 17h8"></path></>
    },
    {
      title: 'Diaspora & International Client Support',
      description: 'We provide on-ground assistance in Ghana for clients abroad who need trusted people to coordinate tasks and responsibilities on their behalf.',
      icon: <><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"></path></>
    }
  ];

  const reasons = [
    {
      title: 'Dependability',
      description: 'We understand the importance of completing assigned tasks responsibly and communicating clearly.'
    },
    {
      title: 'Convenience',
      description: 'We help reduce the burden of everyday responsibilities and make it easier to get things done.'
    },
    {
      title: 'Accountability',
      description: 'We value transparency, proper coordination and communication throughout service delivery.'
    },
    {
      title: 'Flexible Support',
      description: 'We work with individuals, families, professionals and businesses with different service requirements.'
    },
    {
      title: 'Local Presence, Wider Reach',
      description: 'Our operations are based in Ghana, allowing us to assist clients locally and internationally.'
    }
  ];

  return (
    <>
      {/* Hero Section */}
      <section
        className="hero"
        aria-label="Run My Errand featured images"
        aria-roledescription="carousel"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
      >
        <div className="hero-slide-backgrounds" id="homepage-hero-slides" aria-hidden="true">
          {heroSlides.map((image, index) => (
            <div
              key={image}
              className={`hero-slide-background${index === heroSlideIndex ? ' is-active' : ''}`}
              style={{
                backgroundImage: `linear-gradient(90deg, rgba(7, 18, 30, 0.88) 0%, rgba(7, 18, 30, 0.68) 52%, rgba(7, 18, 30, 0.2) 100%), url("${image}")`
              }}
            />
          ))}
        </div>
        <div className="hero-bg-accent"></div>
        <div className="hero-slide-controls" role="group" aria-label="Featured image controls">
          <button type="button" onClick={showPreviousHeroSlide} aria-label="Previous hero image" aria-controls="homepage-hero-slides">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <span className="hero-slide-status" aria-live="polite">
            Slide {heroSlideIndex + 1} of {heroSlides.length}
          </span>
          <button type="button" onClick={showNextHeroSlide} aria-label="Next hero image" aria-controls="homepage-hero-slides">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
        <div className="container hero-grid">
          <div className="hero-content">
            <h1 className="hero-headline">Your Trusted Partner in Getting Things Done.</h1>
            <p className="hero-subheadline">Whether you're in Ghana or abroad, Run My Errand makes it easier to manage everyday tasks, coordinate important services and oversee responsibilities in Ghana. We bring convenience, dependable assistance and peace of mind to individuals, families and businesses.</p>
            <div className="hero-cta">
              <Link to="/dashboard?tab=book" className="btn btn-primary">
                Request a Service
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </Link>
              <Link to="/services" className="btn btn-secondary">Explore Our Services</Link>
            </div>
            <div className="hero-trust-metrics">
              <div className="hero-metric">
                <h4>In Ghana</h4>
                <p>Local assistance</p>
              </div>
              <div className="hero-metric">
                <h4>Abroad?</h4>
                <p>Diaspora support</p>
              </div>
              <div className="hero-metric">
                <h4>Flexible</h4>
                <p>Personal & business</p>
              </div>
            </div>
          </div>
          
        </div>
        <div className="hero-slide-indicators" role="group" aria-label="Choose a hero image">
          {heroSlides.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => setHeroSlideIndex(index)}
              className={index === heroSlideIndex ? 'is-active' : ''}
              aria-label={`Show hero image ${index + 1} of ${heroSlides.length}`}
              aria-pressed={index === heroSlideIndex}
              aria-controls="homepage-hero-slides"
            />
          ))}
        </div>
      </section>

      <section className="features rme-introduction">
        <div className="container rme-introduction-grid">
          <div className="section-header">
            <span>About Run My Errand</span>
            <h2>More Than Errands. We Make Things Happen.</h2>
            <p>At Run My Errand, we understand that time, convenience and trust matter. Sometimes, important responsibilities require your attention even when your schedule, location or other commitments make it difficult to attend to them personally.</p>
            <p>That is where we come in. RME provides practical assistance and coordinated support, helping clients get things done with greater convenience and confidence.</p>
            <p>From personal errands and corporate support to property management and on-ground coordination, we are committed to making everyday responsibilities easier.</p>
            <p>Our goal is to build a trusted, structured and scalable service company that connects people with reliable assistance wherever they are.</p>
          </div>
          <div className="hero-visual">
            <div className="hero-circle-backdrop"></div>

            {/* Coordinated personal, business and property support illustration */}
            <svg className="hero-illustration" width="100%" height="100%" viewBox="0 0 500 500" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="250" cy="380" rx="200" ry="40" fill="url(#groundGrad)" />
              <circle cx="250" cy="200" r="160" fill="url(#circleGrad)" />
              <rect x="105" y="178" width="126" height="154" rx="10" fill="#0F2C59" />
              <rect x="120" y="194" width="96" height="122" rx="5" fill="#ffffff" />
              <path d="m137 222 7 7 13-15M166 222h34M137 252l7 7 13-15M166 252h34M137 282l7 7 13-15M166 282h34" stroke="#0052FF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m269 215 54-45 54 45v99h-108v-99Z" fill="#0F2C59" />
              <path d="M284 226h78v78h-78z" fill="#ffffff" />
              <path d="M313 270v34h25v-34a12.5 12.5 0 0 0-25 0Z" fill="#0052FF" />
              <rect x="292" y="237" width="18" height="18" rx="3" fill="#0052FF" opacity="0.22" />
              <rect x="337" y="237" width="18" height="18" rx="3" fill="#0052FF" opacity="0.22" />
              <circle cx="248" cy="310" r="42" fill="#0052FF" />
              <circle cx="248" cy="281" r="15" fill="#ffffff" />
              <path d="M220 324c2-17 13-26 28-26s26 9 28 26" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" />

              <defs>
                <radialGradient id="groundGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" transform="translate(250 380) rotate(90) scale(40 200)">
                  <stop stopColor="#0052FF" stopOpacity="0.15" />
                  <stop offset="1" stopColor="#0052FF" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="circleGrad" x1="90" y1="40" x2="410" y2="360" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#0052FF" stopOpacity="0.06" />
                  <stop offset="1" stopColor="#00D7FF" stopOpacity="0.01" />
                </linearGradient>
              </defs>
            </svg>

            <div className="floating-card floating-card-1 glass">
              <div className="floating-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="4" width="14" height="17" rx="2"></rect>
                  <path d="M9 4.5h6M8 10h8M8 14h8M8 18h5"></path>
                </svg>
              </div>
              <div className="floating-info">
                <span>Personal Assistance</span>
                <span>Everyday tasks and lifestyle support</span>
              </div>
            </div>

            <div className="floating-card floating-card-2 glass">
              <div className="floating-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
              <div className="floating-info">
                <span>Business Support</span>
                <span>Coordination for daily operations</span>
              </div>
            </div>

            <div className="floating-card floating-card-3 glass">
              <div className="floating-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
              </div>
              <div className="floating-info">
                <span>Property Support</span>
                <span>On-ground assistance in Ghana</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services */}
      <section className="features">
        <div className="container">
          <div className="section-header">
            <h2>Practical Support for Everyday Responsibilities</h2>
            <p>From personal errands to business and on-ground coordination, we make it easier to get things done.</p>
          </div>

          <div className="features-grid">
            {coreServices.map((service) => (
              <div key={service.title} className="card feature-card">
                <div className="feature-icon-wrapper">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {service.icon}
                  </svg>
                </div>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <Link to="/services" className="feature-link">
                  Learn more
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </Link>
              </div>
            ))}
          </div>
          
          <div style={{ textAlign: 'center', marginTop: '3.5rem' }}>
            <Link to="/services" className="btn btn-secondary">View All Services</Link>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="why-us">
        <div className="container why-us-grid">
          <div className="why-us-image">
            <svg width="100%" height="340" viewBox="0 0 400 340" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ borderRadius: 'var(--radius-md)' }}>
              <rect width="400" height="340" fill="url(#flyerGrad)" />
              <circle cx="200" cy="170" r="100" fill="#0052FF" opacity="0.1" />
              
              <rect x="180" y="120" width="40" height="70" rx="4" fill="#0F2C59" />
              <circle cx="200" cy="100" r="15" fill="#E2E8F0" />
              <rect x="220" y="130" width="20" height="35" rx="3" fill="#10B981" />
              <line x1="150" y1="230" x2="250" y2="230" stroke="#0F2C59" strokeWidth="4" strokeLinecap="round" />
              <text x="200" y="275" fill="#0F2C59" fontFamily="Poppins" fontWeight="700" fontSize="16" textAnchor="middle">Convenience & Confidence</text>
              <text x="200" y="295" fill="#64748B" fontFamily="Inter" fontSize="12" textAnchor="middle">Support for Life and Business</text>
              <defs>
                <linearGradient id="flyerGrad" x1="0" y1="0" x2="400" y2="340" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#ffffff" />
                  <stop offset="1" stopColor="#F1F5F9" />
                </linearGradient>
              </defs>
            </svg>
            <div className="why-us-badge">
              <span>Ghana</span>
              <span>Local Presence</span>
            </div>
          </div>

          <div className="why-us-content">
            <div className="section-header" style={{ textAlign: 'left', marginBottom: '2.5rem' }}>
              <h2>Why Choose RME?</h2>
              <p>Dependable, convenient and accountable assistance for individuals, families and businesses.</p>
            </div>

            <div className="why-us-list">
              {reasons.map((reason) => (
                <div key={reason.title} className="why-us-item">
                  <div className="why-us-check">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </div>
                  <div className="why-us-info">
                    <h3>{reason.title}</h3>
                    <p>{reason.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="trusted" id="testimonials">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <h2>What Our Clients Say</h2>
            <p>We value the confidence clients place in us.</p>
            <ClientTestimonials />
          </div>
        </div>
      </section>

      {/* Closing Call to Action */}
      <section className="app-preview">
        <div className="container">
          <div className="section-header">
            <h2>Let Us Help You Get It Done.</h2>
            <p>Your time matters. Your responsibilities matter. And the way they are handled matters. Tell us what you need, and let's discuss how RME can assist.</p>
            <Link to="/contact" className="btn btn-primary" style={{ marginTop: '2rem' }}>Contact Run My Errand</Link>
          </div>
        </div>
      </section>
    </>
  );
}
