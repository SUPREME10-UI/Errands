import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ClientTestimonials from '../components/ClientTestimonials';
import { isDemoMode } from '../lib/runtimeMode';
import './testimonials.css';

export default function Testimonials() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    experience: '',
    rating: '',
    permission: false,
  });
  const [hoverRating, setHoverRating] = useState(0);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submissionComplete, setSubmissionComplete] = useState(false);
  const [emailNotificationSent, setEmailNotificationSent] = useState(true);

  useEffect(() => {
    if (!submissionComplete) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSubmissionComplete(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [submissionComplete]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setStatus(null);

    const testimonial = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      location: form.location,
      message: form.experience,
      rating: Number(form.rating),
      permission: form.permission,
      status: 'published',
      createdAt: new Date().toISOString(),
    };

    try {
      if (isDemoMode) {
        const entries = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
        entries.push({ id: `testimonial-${Date.now()}`, ...testimonial });
        localStorage.setItem('demo_testimonials', JSON.stringify(entries));
      } else {
        const response = await fetch('/api/contact-messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            phone: form.phone,
            country: form.location,
            serviceCategory: 'Other',
            preferredDate: '',
            location: form.location,
            message: form.experience,
            preferredContact: 'Email',
            privacyConsent: form.permission,
            subject: 'Client testimonial',
            rating: Number(form.rating),
            website: '',
          }),
        });
        if (!response.ok) throw new Error('Unable to submit testimonial.');
        const result = await response.json();
        setEmailNotificationSent(result.emailNotificationSent !== false);
      }
      setForm({ name: '', email: '', phone: '', location: '', experience: '', rating: '', permission: false });
      setStatus(null);
      setSubmissionComplete(true);
      window.dispatchEvent(new Event('rme:testimonials-updated'));
    } catch (error) {
      console.error('Unable to submit testimonial:', error);
      setStatus({ type: 'danger', message: 'We could not submit your experience. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="testimonials-page" id="testimonials">
      <div className="testimonials-container">
        <header className="testimonials-intro">
          <span className="testimonials-eyebrow">Run My Errand · Client stories</span>
          <h1>Experiences worth sharing</h1>
          <p>Read client experiences and ratings. Reviews are displayed after submission when publication permission is provided.</p>
        </header>

        <section className="testimonials-showcase" aria-label="Published client testimonials">
          <ClientTestimonials />
        </section>

        <section className="testimonials-form-section" id="share-experience">
          <div className="testimonials-form-intro">
            <span className="testimonials-eyebrow">Your feedback matters</span>
            <h2>Share your experience</h2>
            <p>Tell us about the service you received. Your rating and feedback will be visible after you submit with permission.</p>
          </div>

          <div className="testimonials-form-card">
            <form onSubmit={handleSubmit}>
              <div className="testimonials-fields">
                <div className="form-group">
                  <label className="form-label" htmlFor="testimonial-name">Name</label>
                  <input className="form-input" id="testimonial-name" name="name" value={form.name} onChange={handleChange} required maxLength={255} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="testimonial-location">Location</label>
                  <input className="form-input" id="testimonial-location" name="location" value={form.location} onChange={handleChange} required maxLength={255} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="testimonial-email">Email address</label>
                  <input className="form-input" id="testimonial-email" name="email" type="email" value={form.email} onChange={handleChange} required maxLength={255} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="testimonial-phone">Telephone or WhatsApp</label>
                  <input className="form-input" id="testimonial-phone" name="phone" type="tel" value={form.phone} onChange={handleChange} required maxLength={100} />
                </div>
                <fieldset className="testimonial-rating">
                  <legend className="form-label">Your rating</legend>
                  <div className="testimonial-rating-options" onMouseLeave={() => setHoverRating(0)}>
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <label
                        className="testimonial-star-option"
                        key={rating}
                        title={`${rating} ${rating === 1 ? 'star' : 'stars'}`}
                        onMouseEnter={() => setHoverRating(rating)}
                      >
                        <input
                          type="radio"
                          name="rating"
                          value={rating}
                          aria-label={`${rating} ${rating === 1 ? 'star' : 'stars'}`}
                          checked={Number(form.rating) === rating}
                          onChange={handleChange}
                          onFocus={() => setHoverRating(rating)}
                          onBlur={() => setHoverRating(0)}
                          required
                        />
                        <span className={Math.max(hoverRating, Number(form.rating)) >= rating ? 'is-filled' : ''} aria-hidden="true">★</span>
                      </label>
                    ))}
                    <span className="testimonial-rating-caption">
                      {form.rating ? `${form.rating} out of 5` : 'Select a rating'}
                    </span>
                  </div>
                </fieldset>
                <div className="form-group testimonials-message-field">
                  <label className="form-label" htmlFor="testimonial-experience">Your experience</label>
                  <textarea className="form-textarea" id="testimonial-experience" name="experience" rows={5} value={form.experience} onChange={handleChange} required maxLength={5000} />
                </div>
              </div>

              <label className="testimonial-permission" htmlFor="testimonial-permission">
                <input id="testimonial-permission" name="permission" type="checkbox" checked={form.permission} onChange={handleChange} required />
                <span>I give permission for Run My Errand to review this feedback for possible publication.</span>
              </label>

              {status && <div className={`alert alert-${status.type}`} role="status">{status.message}</div>}
              <div className="testimonials-form-actions">
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit Experience'}
                </button>
                <Link to="/" className="btn btn-secondary">Back to Home</Link>
              </div>
            </form>
          </div>
        </section>
      </div>
      {submissionComplete && (
        <div
          className="testimonial-success-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSubmissionComplete(false);
          }}
        >
          <section
            className="testimonial-success-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="testimonial-success-title"
            aria-describedby="testimonial-success-description"
          >
            <div className="testimonial-success-icon" aria-hidden="true">✓</div>
            <h2 id="testimonial-success-title">Review submitted</h2>
            <p id="testimonial-success-description">
              Thank you for sharing your experience. Your review is now visible to clients.
              {!emailNotificationSent && ' The team could not be notified by email, but your review was saved.'}
            </p>
            <button className="btn btn-primary" type="button" autoFocus onClick={() => setSubmissionComplete(false)}>
              Done
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
