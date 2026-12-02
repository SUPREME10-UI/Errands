import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './book-now.css';
import './glass-card.css';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { getServices } from '../lib/dbHelper';
import { isDemoUser } from '../lib/runtimeMode';
import ServiceRequestFields from '../components/ServiceRequestFields';
import { coreServiceCategories, getServiceWorkflow, requiresDeliveryRoute, validateServiceRequest } from '../lib/serviceWorkflows';

export default function BookNow() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [currentStep, setCurrentStep] = useState(1);
  const [category, setCategory] = useState('');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [serviceDetails, setServiceDetails] = useState({});
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('Standard');
  const [loading, setLoading] = useState(false);
  const [modalConfig, setModalConfig] = useState(null);

  const showAlert = (message, title = "Notice", type = "warning") => {
    setModalConfig({ message, title, type });
  };

  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const list = await getServices();
        const mapped = list.map(s => ({
          value: s.title,
          desc: s.workflowConfig?.description || getServiceWorkflow(s.title).description,
          base: s.basePrice,
          pricingMode: s.workflowConfig?.pricingMode || 'fixed',
          workflowConfig: s.workflowConfig
        }));
        const coreServices = coreServiceCategories
          .filter(service => !mapped.some(existing => existing.value === service.title))
          .map(service => ({
            value: service.title,
            desc: getServiceWorkflow(service.title).description,
            base: null
          }));
        const allServices = [...mapped, ...coreServices];
        setCategories(allServices);
      } catch (err) {
        console.error("Error fetching categories in BookNow:", err);
      }
    };
    loadCategories();
  }, []);
  const selectedService = categories.find(service => service.value === category);
  const selectedWorkflowConfig = selectedService?.workflowConfig;

  const handleNextStep = () => {
    if (currentStep === 1 && !category) {
      showAlert('Please select a service category.');
      return;
    }
    if (currentStep === 2) {
      const error = validateServiceRequest(category, serviceDetails, pickup, dropoff, selectedWorkflowConfig);
      if (error) {
        showAlert(error);
        return;
      }
    }
    if (currentStep === 3 && !description.trim()) {
      showAlert('Please describe the support you need.');
      return;
    }
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleBookErrand = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      showAlert("Please log in to submit your errand.", "Authentication Required");
      return;
    }

    setLoading(true);

    const data = {
      category,
      pickupLocation: requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) ? pickup.trim() : '',
      dropoffLocation: requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) ? dropoff.trim() : '',
      serviceDetails,
      description,
      urgency,
      clientName: currentUser.displayName || "Customer",
      clientEmail: currentUser.email,
      userId: currentUser.uid,
      status: "Pending Assignment",
      createdAt: new Date().toISOString()
    };

    if (isDemoUser(currentUser)) {
      try {
        const allOrders = JSON.parse(localStorage.getItem('demo_orders') || '[]');
        const newOrderId = `order-${Date.now()}`;
        const newOrder = { id: newOrderId, ...data };
        allOrders.push(newOrder);
        localStorage.setItem('demo_orders', JSON.stringify(allOrders));
        showAlert(`Errand ${newOrderId} booked successfully!`, "Success", "success");
        setTimeout(() => navigate('/dashboard'), 2000);
      } catch (error) {
        console.error("Error booking errand in demo mode:", error);
        showAlert("Error processing your errand. Please try again.", "Error", "danger");
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) throw new Error('Failed to create order');
      
      const order = await response.json();
      showAlert(`Errand ${order.id} booked successfully!`, "Success", "success");
      setTimeout(() => navigate('/dashboard'), 2000);
    } catch (error) {
      console.error("Error booking errand:", error);
      showAlert("Error processing your errand. Please try again.", "Error", "danger");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="book-now-page">
      <div className="container" style={{ maxWidth: '900px', padding: '40px 20px 60px' }}>
        
        {/* Top Quick Links */}
        <div className="quick-book-cards">
          <a href="https://wa.me/233591355179" target="_blank" rel="noreferrer" className="quick-card whatsapp-card glass-card">
            <div className="quick-icon whatsapp-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51h-.573c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </div>
            <div className="quick-text">
              <h4>Fast Book via WhatsApp</h4>
              <p>Tap to text us directly for quick bookings</p>
            </div>
          </a>
          <a href="mailto:info@runmyerrandgh.com" className="quick-card email-card glass-card">
            <div className="quick-icon email-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
            </div>
            <div className="quick-text">
              <h4>Book via Email</h4>
              <p>For detailed or bulk corporate requests</p>
            </div>
          </a>
        </div>

        {/* Main Wizard Card */}
        <div className="wizard-main-card glass-card">
          <div className="wizard-header">
            <div className="wizard-header-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                <polyline points="2 12 12 17 22 12"></polyline>
                <polyline points="2 17 12 22 22 17"></polyline>
              </svg>
            </div>
            <div className="wizard-header-text">
              <h2>Request a Service</h2>
              <p>Tell us what you need. We will review the scope and coordinate the right support.</p>
            </div>
          </div>
          
          <hr className="wizard-divider" />

          {/* Stepper */}
          <div className="standalone-stepper">
            {[1, 2, 3, 4].map((step, idx) => (
              <React.Fragment key={step}>
                <div className={`stepper-circle ${currentStep === step ? 'active' : currentStep > step ? 'completed' : ''}`}>
                  {step}
                </div>
                {idx < 3 && <div className={`stepper-line ${currentStep > step ? 'completed' : ''}`}></div>}
              </React.Fragment>
            ))}
          </div>

          <form onSubmit={handleBookErrand} className="standalone-wizard-form">
            {currentStep === 1 && (
              <div className="wizard-step-content">
                <h3 className="step-title">Step 1: Select a Service</h3>
                <div className="form-group">
                  <label className="form-label">Service category</label>
                  <Select value={category} onValueChange={(val) => {
                    setCategory(val);
                    setServiceDetails({});
                    setPickup('');
                    setDropoff('');
                  }}>
                    <SelectTrigger className="w-full h-auto p-4 rounded-lg border-[1px] border-solid border-[var(--border)] bg-transparent hover:bg-transparent focus:ring-0">
                      <div className="flex items-center gap-4">
                        <div className="bg-blue-50 p-2 rounded-lg text-blue-500">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                            <line x1="12" y1="22.08" x2="12" y2="12"></line>
                          </svg>
                        </div>
                        <div className="text-left">
                          <div className="font-bold text-[var(--text)]">
                            {category || "Select a Category"}
                          </div>
                          <div className="text-sm text-[var(--text-light)]">
                            {category ? categories.find(c => c.value === category)?.desc : 'Choose from our options'}
                          </div>
                        </div>
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>
                          <div className="font-semibold text-[var(--text)] flex items-center justify-between gap-4">
                            <span>{cat.value}</span>
                            {cat.pricingMode === 'quote'
                              ? <span className="text-xs text-blue-600 font-bold">Quote required</span>
                              : cat.base > 0 && <span className="text-xs text-blue-600 font-bold">{cat.pricingMode === 'starting' ? 'From' : ''} GHS {cat.base}</span>}
                          </div>
                          <div className="text-xs text-[var(--text-light)]">{cat.desc}</div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="wizard-step-content">
                <h3 className="step-title">Step 2: Request Details</h3>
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
            )}

            {currentStep === 3 && (
              <div className="wizard-step-content">
                <h3 className="step-title">Step 3: Timing & Instructions</h3>
                <div className="form-group">
                  <label className="form-label">Timing preference</label>
                  <select className="form-select" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
                    <option value="Standard">Standard review</option>
                    <option value="Urgent">Time-sensitive</option>
                    <option value="Express">Highest priority (subject to availability)</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginTop: '1rem' }}>
                  <label className="form-label">Additional instructions</label>
                  <textarea className="form-textarea" rows="4" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Share any context, access arrangements, approvals or other instructions..."></textarea>
                </div>
                <p className="service-request-note">Timing and availability are confirmed after the request is reviewed. RME will confirm the scope, quotation and any third-party costs before proceeding.</p>
              </div>
            )}

            {currentStep === 4 && (
              <div className="wizard-step-content">
                <h3 className="step-title">Step 4: Review & Confirm</h3>
                <div className="service-request-overview" style={{ marginBottom: '1rem' }}>
                  <h3>{getServiceWorkflow(category, selectedWorkflowConfig).title}</h3>
                  <p>{category}</p>
                  {selectedService?.pricingMode === 'quote'
                    ? <p>Pricing: quote after review</p>
                    : selectedService?.base > 0 && <p>Pricing: {selectedService.pricingMode === 'starting' ? 'from ' : ''}GHS {selectedService.base}</p>}
                  {requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) && <p>{pickup} → {dropoff}</p>}
                  {!requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) && serviceDetails.serviceLocation && (
                    <p>{getServiceWorkflow(category, selectedWorkflowConfig).locationLabel || 'Service location'}: {serviceDetails.serviceLocation}</p>
                  )}
                  {Object.entries(serviceDetails).filter(([key, value]) => value && key !== 'requiresTransport' && key !== 'serviceLocation').map(([key, value]) => (
                    <p key={key}><strong>{key.replace(/([A-Z])/g, ' $1').replace(/^./, char => char.toUpperCase())}:</strong> {value}</p>
                  ))}
                </div>
              </div>
            )}

            <hr className="wizard-divider" style={{ marginTop: '2rem' }} />

            <div className="wizard-footer" style={{ display: 'flex', justifyContent: currentStep > 1 ? 'space-between' : 'flex-end', paddingTop: '1rem' }}>
              {currentStep > 1 && (
                <button type="button" className="btn btn-secondary" onClick={handlePrevStep}>Back</button>
              )}
              {currentStep < 4 ? (
                <button type="button" className="btn btn-primary" onClick={handleNextStep} style={{ borderRadius: '24px', padding: '0.75rem 2rem' }}>Continue</button>
              ) : (
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ borderRadius: '24px', padding: '0.75rem 2rem' }}>
                  {loading ? 'Submitting...' : 'Submit Errand'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Nice UI Modal for Alerts */}
      {modalConfig && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }} onClick={() => setModalConfig(null)}>
          <div style={{ background: 'var(--bg)', padding: '2rem', borderRadius: '16px', maxWidth: '400px', width: '90%', textAlign: 'center', boxShadow: '0 10px 40px rgba(0,0,0,0.2)', border: '1px solid var(--border)' }} onClick={e => e.stopPropagation()}>
            <div style={{ marginBottom: '1rem', color: modalConfig.type === 'danger' ? '#ef4444' : modalConfig.type === 'success' ? '#10b981' : '#f59e0b' }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto' }}>
                {modalConfig.type === 'danger' && <circle cx="12" cy="12" r="10"></circle>}
                {modalConfig.type === 'danger' && <line x1="12" y1="8" x2="12" y2="12"></line>}
                {modalConfig.type === 'danger' && <line x1="12" y1="16" x2="12.01" y2="16"></line>}
                
                {modalConfig.type === 'warning' && <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>}
                {modalConfig.type === 'warning' && <line x1="12" y1="9" x2="12" y2="13"></line>}
                {modalConfig.type === 'warning' && <line x1="12" y1="17" x2="12.01" y2="17"></line>}

                {modalConfig.type === 'success' && <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>}
                {modalConfig.type === 'success' && <polyline points="22 4 12 14.01 9 11.01"></polyline>}
              </svg>
            </div>
            <h3 style={{ marginBottom: '0.75rem', fontSize: '1.25rem' }}>{modalConfig.title}</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: '1.5' }}>{modalConfig.message}</p>
            <button className="btn btn-primary" style={{ width: '100%', padding: '0.75rem', borderRadius: '8px' }} onClick={() => {
              setModalConfig(null);
              if (modalConfig.message.includes('log in')) {
                navigate('/login', { state: { from: location.pathname } });
              }
            }}>
              Okay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
