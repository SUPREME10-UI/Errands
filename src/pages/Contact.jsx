import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { isDemoMode } from '../lib/runtimeMode';
import {
  ArrowRight,
  Mail,
  MapPin,
  MessageCircle,
  Phone
} from 'lucide-react';
import './contact.css';

const initialFormData = {
  name: '',
  email: '',
  phone: '',
  country: '',
  serviceCategory: '',
  preferredDate: '',
  location: '',
  message: '',
  preferredContact: '',
  privacyConsent: false,
  website: ''
};

const serviceCategories = [
  'Personal Errands & Lifestyle Support',
  'Corporate & Business Support',
  'Property & House Management',
  'Site Inspection & Project Support',
  'Documentation & Compliance Assistance',
  'Diaspora & International Client Support',
  'Other'
];

const contactLinks = [
  {
    icon: Mail,
    title: 'Email our team',
    label: 'info@runmyerrandgh.com',
    href: 'mailto:info@runmyerrandgh.com'
  },
  {
    icon: Phone,
    title: 'Call us',
    label: '+233 591 355 179',
    href: 'tel:+233591355179'
  },
  {
    icon: MessageCircle,
    title: 'Chat on WhatsApp',
    label: '+233 504 979 620',
    href: 'https://wa.me/233504979620',
    external: true
  }
];

function GlobeIllustration() {
  return (
    <div className="contact-globe-wrap" aria-hidden="true">
      <div className="contact-globe">
        <svg viewBox="0 0 360 360" role="presentation">
          <defs>
            <radialGradient id="rme-contact-globe-fill" cx="32%" cy="28%" r="78%">
              <stop offset="0%" stopColor="#f8fcff" />
              <stop offset="68%" stopColor="#e9f2fb" />
              <stop offset="100%" stopColor="#d7e7f6" />
            </radialGradient>
            <radialGradient id="rme-contact-globe-shade" cx="50%" cy="45%" r="56%">
              <stop offset="58%" stopColor="#0f2c59" stopOpacity="0" />
              <stop offset="100%" stopColor="#0f2c59" stopOpacity="0.22" />
            </radialGradient>
            <clipPath id="rme-contact-globe-clip">
              <circle cx="180" cy="180" r="166" />
            </clipPath>
          </defs>
          <circle cx="180" cy="180" r="166" fill="url(#rme-contact-globe-fill)" />
          <g clipPath="url(#rme-contact-globe-clip)">
            <g className="contact-globe-map-belt">
              <g>
                <image
                  href="/images/rme-dotted-world.svg"
                  x="-8"
                  y="84"
                  width="376"
                  height="190"
                  preserveAspectRatio="xMidYMid meet"
                  opacity="0.76"
                />
                <path className="contact-globe-route" d="M82 216c31-93 148-104 199-24" />
                <circle className="contact-globe-pulse" cx="190" cy="189" r="7" />
                <circle cx="190" cy="189" r="3.5" fill="#f2bc3c" />
              </g>
              <g transform="translate(376 0)">
                <image
                  href="/images/rme-dotted-world.svg"
                  x="-8"
                  y="84"
                  width="376"
                  height="190"
                  preserveAspectRatio="xMidYMid meet"
                  opacity="0.76"
                />
                <path className="contact-globe-route" d="M82 216c31-93 148-104 199-24" />
                <circle className="contact-globe-pulse" cx="190" cy="189" r="7" />
                <circle cx="190" cy="189" r="3.5" fill="#f2bc3c" />
              </g>
            </g>
            <g className="contact-globe-graticule" fill="none">
              <ellipse cx="180" cy="180" rx="162" ry="48" />
              <ellipse cx="180" cy="180" rx="162" ry="100" />
              <ellipse cx="180" cy="180" rx="55" ry="162" />
              <ellipse cx="180" cy="180" rx="112" ry="162" />
              <path d="M18 180h324M34 118c80 39 212 39 292 0M34 242c80-39 212-39 292 0" />
            </g>
            <circle cx="180" cy="180" r="166" fill="url(#rme-contact-globe-shade)" />
          </g>
          <circle className="contact-globe-outline" cx="180" cy="180" r="166" />
        </svg>
      </div>
    </div>
  );
}

export default function Contact() {
  const [searchParams] = useSearchParams();
  const isQuoteRequest = searchParams.get('intent') === 'quote';
  const [formData, setFormData] = useState(initialFormData);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData(previous => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setStatus(null);

    const submission = {
      ...formData,
      subject: isQuoteRequest ? `Quote request: ${formData.serviceCategory}` : formData.serviceCategory
    };

    if (isDemoMode) {
      try {
        const messages = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
        const { website, ...storedFormData } = submission;
        messages.push({
          id: `msg-${Date.now()}`,
          ...storedFormData,
          status: 'unread',
          createdAt: new Date().toISOString()
        });
        localStorage.setItem('demo_contact_messages', JSON.stringify(messages));
        setStatus({
          type: 'info',
          message: `Demo mode: your ${isQuoteRequest ? 'quote request' : 'enquiry'} was saved in this browser only. No email was sent.`
        });
        setFormData(initialFormData);
      } catch (error) {
        console.error('Error saving contact message in demo mode:', error);
        setStatus({ type: 'danger', message: 'We could not save your enquiry. Please email us directly.' });
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const response = await fetch('/api/contact-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission)
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to send your enquiry.');
      }

      const receivedMessage = isQuoteRequest
        ? 'Thank you for requesting a quote. Our team will review your request and contact you using the details provided.'
        : 'Thank you for contacting Run My Errand. Your enquiry has been received. Our team will review your request and contact you using the details provided.';
      setStatus({
        type: 'success',
        message: result.emailNotificationSent === false
          ? `${receivedMessage} The request was saved, but our email notification was delayed. For urgent matters, call or WhatsApp us.`
          : receivedMessage
      });
      setFormData(initialFormData);
    } catch (error) {
      console.error('Error submitting contact enquiry:', error);
      setStatus({
        type: 'danger',
        message: `We could not send your ${isQuoteRequest ? 'quote request' : 'enquiry'}. Please email info@runmyerrandgh.com or try again.`
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="contact-page">
      <div className="contact-container">
        <motion.header
          className="contact-intro"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
        >
          <h1>{isQuoteRequest ? 'Request a Quote' : 'Contact Support'}</h1>
          <p>
            {isQuoteRequest
              ? 'Tell us what you need and our team will review the details and prepare a quotation.'
              : 'Have questions regarding bulk corporate services, document clearance insurance, or custom logistical integrations? Our operations managers are here to assist.'}
          </p>
        </motion.header>

        <div className="contact-layout">
          <motion.aside
            className="contact-info"
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <div className="contact-info-heading">
              <span className="contact-section-kicker">We’re here to help</span>
              <h2>Get in touch</h2>
              <p>Choose the channel that works best for you. Our team will help coordinate your next steps.</p>
            </div>

            <div className="contact-links">
              {contactLinks.map(({ icon: Icon, title, label, href, external }, index) => (
                <motion.a
                  className="contact-link-card"
                  href={href}
                  key={label}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noopener noreferrer' : undefined}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.2 + index * 0.08 }}
                >
                  <span className="contact-link-icon"><Icon size={17} strokeWidth={1.8} /></span>
                  <span className="contact-link-copy">
                    <span>{title}</span>
                    <strong>{label}</strong>
                  </span>
                </motion.a>
              ))}
            </div>

            <div className="contact-globe-stage">
              <GlobeIllustration />
              <div className="contact-globe-fade" />
            </div>
            <div className="contact-business-note">
              <MapPin size={16} />
              <span>On-the-ground support across Ghana</span>
            </div>
          </motion.aside>

          <motion.div
            id="contact-form"
            className="contact-form-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <div className="contact-form-heading">
              <span className="contact-section-kicker">{isQuoteRequest ? 'Tell us about your request' : 'We’ll get back to you'}</span>
              <h2>{isQuoteRequest ? 'Request a Quote' : 'Send a message'}</h2>
              <p>{isQuoteRequest
                ? 'Share the details below so we can prepare a quotation.'
                : 'Fill in a few details and our team will follow up.'}</p>
            </div>

            <div className="contact-form-divider" aria-hidden="true" />

            <form onSubmit={handleSubmit} className="contact-form">
              <div className="contact-honeypot" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field empty</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex="-1"
                  autoComplete="off"
                  value={formData.website}
                  onChange={handleChange}
                />
              </div>

              <div className="contact-fields-grid">
                <div className="contact-field">
                  <label htmlFor="contact-name">Full name <span>*</span></label>
                  <input id="contact-name" name="name" type="text" required maxLength={255} autoComplete="name" placeholder="Your name" value={formData.name} onChange={handleChange} />
                </div>
                <div className="contact-field">
                  <label htmlFor="contact-phone">Telephone / WhatsApp <span>*</span></label>
                  <input id="contact-phone" name="phone" type="tel" required maxLength={100} autoComplete="tel" placeholder="+233 ..." value={formData.phone} onChange={handleChange} />
                </div>
                <div className="contact-field">
                  <label htmlFor="contact-email">Email address <span>*</span></label>
                  <input id="contact-email" name="email" type="email" required maxLength={255} autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} />
                </div>
                <div className="contact-field">
                  <label htmlFor="contact-country">Country of residence <span>*</span></label>
                  <input id="contact-country" name="country" type="text" required maxLength={255} autoComplete="country-name" placeholder="Country" value={formData.country} onChange={handleChange} />
                </div>
                <div className="contact-field">
                  <label htmlFor="contact-service">Service category <span>*</span></label>
                  <select id="contact-service" name="serviceCategory" required value={formData.serviceCategory} onChange={handleChange}>
                    <option value="">Select a service</option>
                    {serviceCategories.map(category => <option key={category} value={category}>{category}</option>)}
                  </select>
                </div>
                <div className="contact-field">
                  <label htmlFor="contact-date">Preferred service date <span className="contact-optional">(optional)</span></label>
                  <input id="contact-date" name="preferredDate" type="date" value={formData.preferredDate} onChange={handleChange} />
                </div>
                <div className="contact-field contact-field-wide">
                  <label htmlFor="contact-location">Location of assignment in Ghana <span>*</span></label>
                  <input id="contact-location" name="location" type="text" required maxLength={1000} placeholder="City, area or address" value={formData.location} onChange={handleChange} />
                </div>
                <div className="contact-field contact-field-wide">
                  <label htmlFor="contact-message">Description of request <span>*</span></label>
                  <textarea id="contact-message" name="message" rows={4} required maxLength={5000} placeholder="Tell us what you need help with..." value={formData.message} onChange={handleChange} />
                </div>
                <div className="contact-field contact-field-wide">
                  <label htmlFor="contact-preferred">Preferred contact method <span>*</span></label>
                  <select id="contact-preferred" name="preferredContact" required value={formData.preferredContact} onChange={handleChange}>
                    <option value="">Select a contact method</option>
                    <option value="Email">Email</option>
                    <option value="Telephone">Telephone</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                </div>
              </div>

              <label className="contact-consent" htmlFor="contact-consent">
                <input id="contact-consent" name="privacyConsent" type="checkbox" required checked={formData.privacyConsent} onChange={handleChange} />
                <span>I consent to the handling of my information as described in the <Link to="/privacy">Privacy Policy</Link>. <span aria-hidden="true">*</span></span>
              </label>

              {status && (
                <div className={`contact-status contact-status-${status.type}`} role="status" aria-live="polite">
                  {status.message}
                </div>
              )}

              <button className="btn btn-primary contact-submit" type="submit" disabled={loading}>
                <span>{loading ? 'Sending…' : isQuoteRequest ? 'Submit Quote Request' : 'Send Enquiry'}</span>
                {!loading && <ArrowRight size={17} />}
              </button>
              <p className="contact-form-footnote">Required fields are marked <span>*</span></p>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
