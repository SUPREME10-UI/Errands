export default function ExperienceModal({
  open,
  submitted,
  form,
  hoverRating,
  setHoverRating,
  status,
  loading,
  onClose,
  onChange,
  onSubmit,
}) {
  if (!open) return null;

  return (
    <div
      className="dash-experience-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="dash-experience-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="experience-modal-title"
      >
        {submitted ? (
          <div className="dash-experience-success">
            <div className="dash-experience-success-icon" aria-hidden="true">✓</div>
            <h2 id="experience-modal-title">Experience submitted</h2>
            <p>Thank you for sharing your experience with Run My Errand.</p>
            <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>
              Done
            </button>
          </div>
        ) : (
          <>
            <header className="dash-experience-header">
              <div>
                <span>Client feedback</span>
                <h2 id="experience-modal-title">Share your experience</h2>
              </div>
              <button type="button" className="dash-experience-close" onClick={onClose} aria-label="Close">×</button>
            </header>

            <form className="dash-experience-form" onSubmit={onSubmit}>
              <div className="dash-experience-fields">
                <label>
                  <span>Name</span>
                  <input name="name" value={form.name} onChange={onChange} required maxLength={255} />
                </label>
                <label>
                  <span>Location</span>
                  <input name="location" value={form.location} onChange={onChange} required maxLength={255} />
                </label>
                <label>
                  <span>Email address</span>
                  <input name="email" type="email" value={form.email} onChange={onChange} required maxLength={255} />
                </label>
                <label>
                  <span>Telephone or WhatsApp</span>
                  <input name="phone" type="tel" value={form.phone} onChange={onChange} required maxLength={100} />
                </label>
              </div>

              <fieldset className="dash-experience-rating">
                <legend>Your rating</legend>
                <div onMouseLeave={() => setHoverRating(0)}>
                  {[1, 2, 3, 4, 5].map(rating => (
                    <label key={rating} title={`${rating} ${rating === 1 ? 'star' : 'stars'}`}>
                      <input
                        type="radio"
                        name="rating"
                        value={rating}
                        checked={Number(form.rating) === rating}
                        onChange={onChange}
                        onMouseEnter={() => setHoverRating(rating)}
                        required
                      />
                      <span className={Math.max(hoverRating, Number(form.rating)) >= rating ? 'filled' : ''}>★</span>
                    </label>
                  ))}
                  <small>{form.rating ? `${form.rating} out of 5` : 'Select a rating'}</small>
                </div>
              </fieldset>

              <label className="dash-experience-message">
                <span>Your experience</span>
                <textarea name="experience" value={form.experience} onChange={onChange} rows={5} required maxLength={5000} />
              </label>

              <label className="dash-experience-permission">
                <input name="permission" type="checkbox" checked={form.permission} onChange={onChange} required />
                <span>I give permission for Run My Errand to review this feedback for possible publication.</span>
              </label>

              {status && <p className="dash-experience-error" role="alert">{status}</p>}

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Submitting…' : 'Submit Experience'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
