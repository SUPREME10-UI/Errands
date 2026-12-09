import React from 'react';
import ServiceRequestFields from '../ServiceRequestFields';
import { getServiceWorkflow, requiresDeliveryRoute } from '../../lib/serviceWorkflows';
import { URGENCY_OPTIONS, Icon } from './DashboardShared';

export default function BookingWizardTab({
  currentStep,
  setCurrentStep,
  categoriesList,
  category,
  setCategory,
  selectedWorkflowConfig,
  serviceDetails,
  setServiceDetails,
  pickup,
  setPickup,
  dropoff,
  setDropoff,
  urgency,
  setUrgency,
  description,
  setDescription,
  bookingLoading,
  handlePrevStep,
  handleNextStep,
  handleBookErrand,
}) {
  const step2Label = requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig)
    ? 'Route'
    : 'Scope';

  return (
    <div className="wizard-grid">
      <div className="wizard-card">
        <div className="wizard-progress-row">
          <div className="stepper-container">
            {[1, 2, 3, 4].map((s, i) => (
              <React.Fragment key={s}>
                <div
                  className={`step-node ${currentStep === s ? 'active' : ''} ${currentStep > s ? 'completed' : ''}`}
                  onClick={() => currentStep > s && setCurrentStep(s)}
                  style={{ cursor: currentStep > s ? 'pointer' : 'default' }}
                >
                  <div className="step-num">
                    {currentStep > s ? <Icon name="check" size={14} /> : s}
                  </div>
                  <span className="step-label">{['Category', step2Label, 'Details', 'Confirm'][i]}</span>
                </div>
                {i < 3 && <div className={`step-connector ${currentStep > s ? 'done' : ''}`} />}
              </React.Fragment>
            ))}
          </div>

          <p className="service-request-quote-note">
            Each assignment is scoped and quoted individually. We confirm availability, service fees and any third-party costs before proceeding.
          </p>
        </div>

        <form onSubmit={handleBookErrand} id="errand-wizard-form">
          {/* Step 1: Category */}
          <div className={`wizard-panel ${currentStep === 1 ? 'active' : ''}`}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.35rem' }}>What service do you need?</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>Choose the type of assistance or coordination you need.</p>
            <div className="cat-grid">
              {categoriesList.map(cat => (
                <div
                  key={cat.value}
                  className={`cat-card ${category === cat.value ? 'selected' : ''}`}
                  onClick={() => {
                    if (category !== cat.value) {
                      setCategory(cat.value);
                      setServiceDetails({});
                      setPickup('');
                      setDropoff('');
                    }
                  }}
                  id={`cat-${cat.value.replace(/\W/g, '-')}`}
                >
                  <div className="cat-icon">{cat.icon}</div>
                  <div className="cat-name">{cat.value}</div>
                  <div className="cat-desc">{cat.desc}</div>
                  {cat.pricingMode === 'quote' ? (
                    <div className="cat-desc"><strong>Quote after review</strong></div>
                  ) : cat.base > 0 && (
                    <div className="cat-desc">
                      <strong>{cat.pricingMode === 'starting' ? 'From ' : ''}GHS {cat.base}</strong>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step 2: Service-specific request details */}
          <div className={`wizard-panel ${currentStep === 2 ? 'active' : ''}`}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1rem' }}>Request details</h2>
            <ServiceRequestFields
              category={category}
              workflowConfig={selectedWorkflowConfig}
              details={serviceDetails}
              onDetailsChange={setServiceDetails}
              pickup={pickup}
              onPickupChange={setPickup}
              dropoff={dropoff}
              onDropoffChange={setDropoff}
            />
          </div>

          {/* Step 3: Timing & Details */}
          <div className={`wizard-panel ${currentStep === 3 ? 'active' : ''}`}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.35rem' }}>Timing & Instructions</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>Tell us your preferred timing and any additional instructions.</p>

            <div className="urgency-grid" style={{ marginBottom: '1.5rem' }}>
              {URGENCY_OPTIONS.map(opt => (
                <div
                  key={opt.value}
                  className={`urgency-option ${urgency === opt.value ? 'selected' : ''}`}
                  onClick={() => setUrgency(opt.value)}
                  id={`urgency-${opt.value}`}
                >
                  <div>
                    <div className="urgency-option-name">{opt.label}</div>
                    <div className="urgency-option-desc">{opt.sub}</div>
                  </div>
                  <span className="urgency-option-price" style={{ color: opt.colour }}>
                    Timing preference
                  </span>
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="errand-desc">Additional instructions *</label>
              <textarea
                id="errand-desc"
                className="route-input"
                rows={4}
                style={{ resize: 'vertical', paddingLeft: '1rem' }}
                placeholder="Share useful context, access arrangements, approvals or other instructions."
                value={description}
                onChange={e => setDescription(e.target.value)}
                maxLength={500}
              />
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.35rem', textAlign: 'right' }}>{description.length}/500</div>
            </div>
            <p className="service-request-quote-note">Requested timing is subject to review and availability. RME will confirm the scope, quotation and any third-party costs before proceeding.</p>
          </div>

          {/* Step 4: Confirm */}
          <div className={`wizard-panel ${currentStep === 4 ? 'active' : ''}`}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.35rem' }}>Review & Confirm</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>Check the request details before submitting.</p>

            <div style={{ background: 'var(--bg-light)', borderRadius: '12px', padding: '1.1rem 1.25rem', border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.875rem', color: 'var(--text-main)' }}>📋 Service Request Summary</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.82rem' }}>
                {[
                  ['Service', category],
                  ['Timing preference', urgency],
                  ...(requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) ? [['Pickup', pickup], ['Destination', dropoff]] : []),
                  ...(serviceDetails.serviceLocation ? [[getServiceWorkflow(category, selectedWorkflowConfig).locationLabel || 'Service location', serviceDetails.serviceLocation]] : []),
                ].map(([k, v]) => (
                  <div key={k}>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.15rem' }}>{k}</div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{v || '—'}</div>
                  </div>
                ))}
              </div>
              {Object.entries(serviceDetails).filter(([key, value]) => value && key !== 'requiresTransport' && key !== 'serviceLocation').map(([key, value]) => (
                <div key={key} style={{ marginTop: '0.55rem', fontSize: '0.82rem' }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
                    {getServiceWorkflow(category, selectedWorkflowConfig).fields.find(field => field.name === key)?.label || key}:
                  </span>{' '}
                  <span style={{ color: 'var(--text-main)' }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="wizard-actions">
            {currentStep > 1 && (
              <button type="button" className="order-btn" onClick={handlePrevStep}>
                ← Back
              </button>
            )}
            <div style={{ marginLeft: 'auto' }}>
              {currentStep < 4 ? (
                <button type="button" className="order-btn primary" onClick={handleNextStep}>
                  Continue →
                </button>
              ) : (
                <button
                  type="submit"
                  className="order-btn primary"
                  disabled={bookingLoading}
                  id="confirm-book-btn"
                  style={{ opacity: bookingLoading ? 0.7 : 1 }}
                >
                  {bookingLoading ? '⏳ Submitting…' : '✓ Submit Request'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
