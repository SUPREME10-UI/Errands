import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getServices } from '../lib/dbHelper';
import { coreServiceCategories, getServiceWorkflow } from '../lib/serviceWorkflows';
import '../components/service-request-fields.css';

const iconMap = {
  Briefcase: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
    </svg>
  ),
  Truck: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <rect x="1" y="3" width="15" height="13" rx="2" ry="2"></rect>
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
      <circle cx="5.5" cy="18.5" r="2.5"></circle>
      <circle cx="18.5" cy="18.5" r="2.5"></circle>
    </svg>
  ),
  Plane: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path>
    </svg>
  ),
  ShoppingCart: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="9" cy="21" r="1"></circle>
      <circle cx="20" cy="21" r="1"></circle>
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
    </svg>
  ),
  Home: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
      <polyline points="9 22 9 12 15 12 15 22"></polyline>
    </svg>
  ),
  FileText: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
      <polyline points="14 2 14 8 20 8"></polyline>
      <line x1="16" y1="13" x2="8" y2="13"></line>
      <line x1="16" y1="17" x2="8" y2="17"></line>
      <polyline points="10 9 9 9 8 9"></polyline>
    </svg>
  ),
  Camera: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
      <circle cx="12" cy="13" r="4"></circle>
    </svg>
  )
};

const detailedServices = [
  {
    title: 'Personal Errands & Lifestyle Support',
    description: 'We help individuals manage everyday responsibilities through practical assistance and coordinated errands.',
    items: [
      'Personal shopping and grocery sourcing.',
      'Parcel pickup and delivery.',
      'Bill payment assistance.',
      'Bank-related errands and follow-ups.',
      'Collection and delivery of requested items.',
      'Vendor sourcing and coordination.',
      'Other agreed personal errands.'
    ]
  },
  {
    title: 'Corporate & Business Support',
    description: 'We support businesses and professionals with practical administrative and operational tasks.',
    items: [
      'Corporate errands and administrative assistance.',
      'Procurement and purchasing coordination.',
      'Vendor sourcing and liaison.',
      'Document collection and delivery.',
      'Office-related errands.',
      'Recurring and monthly business support arrangements.',
      'Other agreed operational support services.'
    ]
  },
  {
    title: 'Property & House Management',
    description: 'We help property owners coordinate property-related responsibilities, particularly when they are unavailable to attend personally.',
    items: [
      'Property inspections and condition checks.',
      'Tenant communication and coordination.',
      'Maintenance and repair coordination.',
      'House management support.',
      'Vendor and service-provider coordination.',
      'Property-related errands and follow-ups.',
      'Reporting on assigned property matters.'
    ]
  },
  {
    title: 'Site Inspection & Project Support',
    description: 'We assist clients who need on-ground coordination and updates regarding assigned sites and projects.',
    items: [
      'Site visits and inspections.',
      'Construction progress monitoring and reporting.',
      'Coordination with contractors and service providers.',
      'Follow-up on agreed project activities.',
      'Photo and video updates where appropriate.',
      'General site-related coordination.'
    ],
    note: "RME's role and scope of responsibility will be agreed with the client before work begins. Technical certification and professional engineering services are provided only by appropriately qualified professionals."
  },
  {
    title: 'Documentation & Compliance Assistance',
    description: 'We assist with administrative coordination and follow-up on documentation-related requirements.',
    items: [
      'Document collection and submission coordination.',
      'Administrative follow-ups.',
      'Application-related support.',
      'Appointment and process coordination.',
      'Collection and delivery of documents.',
      'Other agreed documentation-related errands.'
    ],
    note: 'RME does not guarantee approval of applications or provide legal, immigration or regulatory certification services.'
  },
  {
    title: 'Diaspora & International Client Support',
    description: 'We understand that being outside Ghana does not remove your responsibilities at home. Our diaspora support services help clients abroad coordinate tasks and matters in Ghana.',
    items: [
      'Property inspections and coordination.',
      'Shopping and sourcing of requested items.',
      'Document collection and administrative follow-ups.',
      'Vendor and service-provider coordination.',
      'House and property oversight.',
      'Site visits and project updates.',
      'General on-ground assistance.'
    ],
    note: 'Our aim is to provide reliable communication and responsible coordination so that clients can manage important matters from wherever they are.'
  }
];

const corporateServiceAreas = [
  'Administrative and office support.',
  'Procurement and purchasing coordination.',
  'Vendor sourcing and liaison.',
  'Document and parcel management.',
  'Banking and payment-related errands.',
  'Business-related collections and deliveries.',
  'Property and facility coordination.',
  'Recurring operational assistance.'
];

const corporateEngagements = [
  'One-time assignments.',
  'Scheduled errands.',
  'Monthly support arrangements.',
  'Recurring corporate service agreements.',
  'Special projects and coordination assignments.'
];

const diasporaHelp = [
  {
    title: 'Property Matters',
    description: 'Property inspections, tenant communication, maintenance coordination and house oversight.'
  },
  {
    title: 'Shopping & Sourcing',
    description: 'Finding requested items, coordinating purchases, packaging and delivery.'
  },
  {
    title: 'Documentation',
    description: 'Collection, submission coordination and administrative follow-ups.'
  },
  {
    title: 'Site & Project Updates',
    description: 'Site visits, progress updates and coordination with assigned service providers.'
  },
  {
    title: 'General Errands',
    description: 'Personal and business-related tasks requiring on-ground assistance.'
  }
];

const propertySupport = [
  'Property condition inspections.',
  'Tenant communication and coordination.',
  'Maintenance and repair follow-ups.',
  'House management support.',
  'Vendor and contractor coordination.',
  'Site visits and progress reporting.',
  'Property-related collections and errands.'
];

const serviceSteps = [
  {
    title: 'Tell Us What You Need',
    description: 'Contact us through our website, telephone or WhatsApp and explain the task or service you require.'
  },
  {
    title: 'We Review Your Request',
    description: 'We assess the details, location, requirements and feasibility of the assignment.'
  },
  {
    title: 'Receive Your Quotation',
    description: 'We communicate the applicable service fee, expenses, timelines and terms before proceeding.'
  },
  {
    title: 'Confirm the Assignment',
    description: 'Once you approve the quotation and complete the agreed payment arrangements, we begin coordination.'
  },
  {
    title: 'We Get to Work',
    description: 'Our team or assigned service providers carry out the approved assignment.'
  },
  {
    title: 'Receive an Update',
    description: 'We provide agreed updates and confirmation of completion.'
  }
];

function ServiceBulletList({ items }) {
  return (
    <div className="service-items-list">
      {items.map((item) => (
        <div key={item} className="service-item-bullet">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          {item}
        </div>
      ))}
    </div>
  );
}

export default function Services() {
  const location = useLocation();
  const [servicesList, setServicesList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchServicesData = async () => {
      try {
        const data = await getServices();
        const coreServices = coreServiceCategories
          .filter(service => !data.some(existing => existing.title === service.title))
          .map(service => ({
            ...service,
            id: `core-${service.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            desc: getServiceWorkflow(service.title).description,
            basePrice: null
          }));
        setServicesList([...data, ...coreServices]);
      } catch (err) {
        console.error("Error fetching dynamic services:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchServicesData();
  }, []);

  useEffect(() => {
    if (loading || !location.hash) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [loading, location.hash]);

  return (
    <>
      <section className="services-hero">
        <div className="container">
          <h1>Our Professional Services</h1>
          <p>Run My Errand provides personal assistance, business support, property coordination, inspections, documentation help and on-ground support in Ghana.</p>
        </div>
      </section>

      <section className="services-section" aria-label="Service catalogue">
        <div className="container">
          <div className="section-header" style={{ marginBottom: '3rem' }}>
            <span>Available Services</span>
            <h2>Start a Conversation About Your Request</h2>
            <p>Every request is reviewed for scope, location, availability and feasibility before it is confirmed.</p>
          </div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>
              <div className="splash-pulse" style={{ margin: '0 auto 1.5rem', width: '40px', height: '40px' }}></div>
              <p style={{ color: 'var(--text-muted)' }}>Loading our services...</p>
            </div>
          ) : (
            <div className="services-grid">
              {servicesList.map((service, index) => (
                <div key={service.id || index} className="card service-detail-card">
                  <div className="service-header-row">
                    <div className="service-icon-box">
                      {iconMap[service.iconName] || iconMap.Briefcase}
                    </div>
                    <span className="service-badge">{service.badge}</span>
                  </div>
                  <h3>{service.title}</h3>
                  <p className="service-desc">{service.desc || getServiceWorkflow(service.title, service.workflowConfig).description}</p>
                  <div className="service-workflow-preview">
                    <strong>How RME handles it</strong>
                    <ol>
                      {getServiceWorkflow(service.title, service.workflowConfig).steps.map(step => <li key={step}>{step}</li>)}
                    </ol>
                    {getServiceWorkflow(service.title, service.workflowConfig).note && (
                      <p className="service-desc">{getServiceWorkflow(service.title, service.workflowConfig).note}</p>
                    )}
                  </div>
                  {service.workflowConfig?.pricingMode === 'quote' ? (
                    <p className="service-desc"><strong>Pricing:</strong> Quote provided after request review.</p>
                  ) : service.basePrice > 0 && (
                    <p className="service-desc">
                      <strong>Pricing:</strong> {service.workflowConfig?.pricingMode === 'starting' ? 'Starting from ' : 'Fixed fee '}
                      GHS {service.basePrice}
                    </p>
                  )}
                  <div className="service-footer" style={{ justifyContent: 'flex-end' }}>
                    <Link 
                      to={`/dashboard?tab=book&service=${encodeURIComponent(service.title)}`}
                      className="btn btn-primary" 
                      style={{ padding: '0.5rem 1.2rem', fontSize: '0.8rem', width: '100%', textAlign: 'center' }}
                    >
                      Request a Service
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="services-section">
        <div className="container">
          <div className="section-header">
            <span>Our Core Services</span>
            <h2>Practical Assistance for Everyday Responsibilities</h2>
          </div>
          <div className="services-grid">
            {detailedServices.map((service) => (
              <div key={service.title} className="card service-detail-card">
                <h3>{service.title}</h3>
                <p className="service-desc">{service.description}</p>
                <ServiceBulletList items={service.items} />
                {service.note && <p className="service-desc">{service.note}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pricing-info" id="corporate-solutions">
        <div className="container">
          <div className="section-header">
            <span>Corporate Solutions</span>
            <h2>Business Support That Keeps You Moving.</h2>
            <p style={{ marginBottom: '1rem' }}>RME provides flexible support solutions for businesses, institutions, entrepreneurs and professionals who require dependable assistance beyond their regular workforce.</p>
            <p style={{ marginBottom: '1rem' }}>We understand that operational efficiency involves more than the main activities of a business. It also depends on the smaller tasks, follow-ups and coordination that keep things moving.</p>
            <p>Our corporate support services can be arranged as individual assignments or recurring service agreements.</p>
          </div>

          <div className="services-grid">
            <div className="card service-detail-card">
              <h3>Corporate Service Areas</h3>
              <ServiceBulletList items={corporateServiceAreas} />
            </div>
            <div className="card service-detail-card">
              <h3>Flexible Engagement</h3>
              <p className="service-desc">Depending on your requirements, RME can discuss:</p>
              <ServiceBulletList items={corporateEngagements} />
            </div>
          </div>

          <div className="section-header" style={{ margin: '3rem auto 0' }}>
            <h2>Corporate Enquiries</h2>
            <p>We welcome enquiries from businesses and organisations interested in engaging RME for ongoing or project-based support.</p>
            <Link to="/contact" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>Request a Corporate Consultation</Link>
          </div>
        </div>
      </section>

      <section className="services-section" id="diaspora-support">
        <div className="container">
          <div className="section-header">
            <span>Diaspora Support</span>
            <h2>Your Trusted On-Ground Support in Ghana.</h2>
            <p style={{ marginBottom: '1rem' }}>Living abroad should not mean being disconnected from important responsibilities at home.</p>
            <p style={{ marginBottom: '1rem' }}>RME provides on-ground assistance and coordination for individuals and families who need support managing matters in Ghana.</p>
            <p>Whether you are in the United Kingdom, United States, Europe or elsewhere, we help coordinate agreed tasks and provide updates to keep you informed.</p>
          </div>

          <h3 style={{ textAlign: 'center', marginBottom: '2rem' }}>What We Can Help With</h3>
          <div className="services-grid">
            {diasporaHelp.map((item) => (
              <div key={item.title} className="card service-detail-card">
                <h3>{item.title}</h3>
                <p className="service-desc">{item.description}</p>
              </div>
            ))}
          </div>

          <h3 style={{ textAlign: 'center', margin: '4rem 0 2rem' }}>How It Works</h3>
          <div className="services-grid">
            {serviceSteps.slice(0, 5).map((step, index) => (
              <div key={step.title} className="card service-detail-card">
                <span className="service-badge" style={{ alignSelf: 'flex-start', marginBottom: '1rem' }}>Step {index + 1}</span>
                <h3>{step.title}</h3>
                <p className="service-desc">{step.description}</p>
              </div>
            ))}
          </div>

          <p className="section-header" style={{ margin: '2rem auto 0' }}>Every assignment is subject to feasibility, availability, agreed scope and applicable requirements.</p>
          <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
            <Link to="/contact" className="btn btn-primary">Get Assistance in Ghana</Link>
          </div>
        </div>
      </section>

      <section className="pricing-info" id="property-management">
        <div className="container">
          <div className="section-header">
            <span>Property Management</span>
            <h2>Responsible Coordination for Your Property.</h2>
            <p style={{ marginBottom: '1rem' }}>Managing property requires time, attention and dependable communication.</p>
            <p>RME provides property management support and coordination services for owners who need assistance overseeing assigned property-related matters.</p>
          </div>

          <div className="card service-detail-card" style={{ maxWidth: '780px', margin: '0 auto' }}>
            <h3>Our Property Support Services</h3>
            <ServiceBulletList items={propertySupport} />
          </div>

          <div className="section-header" style={{ margin: '3rem auto 0' }}>
            <h2>Property Owners</h2>
            <p style={{ marginBottom: '1rem' }}>We work within the responsibilities agreed with each property owner and provide updates on assigned matters.</p>
            <p>Whether you are based in Ghana or abroad, RME can discuss a suitable arrangement for your property support requirements.</p>
            <Link to="/contact" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>Discuss Property Support</Link>
          </div>
        </div>
      </section>

      <section className="services-section" id="how-it-works">
        <div className="container">
          <div className="section-header">
            <span>How It Works</span>
            <h2>Getting Things Done Should Be Simple.</h2>
          </div>
          <div className="services-grid">
            {serviceSteps.map((step, index) => (
              <div key={step.title} className="card service-detail-card">
                <span className="service-badge" style={{ alignSelf: 'flex-start', marginBottom: '1rem' }}>Step {index + 1}</span>
                <h3>{step.title}</h3>
                <p className="service-desc">{step.description}</p>
              </div>
            ))}
          </div>
          <p className="section-header" style={{ margin: '3rem auto 0' }}>Clear communication. Responsible coordination. Errands done right.</p>
        </div>
      </section>

      <section className="pricing-info" id="pricing">
        <div className="container">
          <div className="section-header">
            <span>Pricing</span>
            <h2>Transparent Pricing. Clear Expectations.</h2>
            <p style={{ marginBottom: '1rem' }}>Every assignment is different. The cost of a service may depend on its nature, location, urgency, duration, resources required and level of coordination involved.</p>
            <p>RME provides quotations based on the details of each request.</p>
          </div>

          <div className="card service-detail-card" style={{ maxWidth: '780px', margin: '0 auto' }}>
            <h3>What Your Quotation May Include</h3>
            <ServiceBulletList items={[
              'Service or coordination fee.',
              'Transportation and logistics.',
              'Third-party purchases or expenses.',
              'Additional labour or service-provider costs.',
              'Other agreed assignment-related expenses.'
            ]} />
          </div>

          <p className="section-header" style={{ margin: '2rem auto 0' }}>
            Any additional expenses outside the approved quotation should be communicated and authorised by the client before they are incurred, except where an agreed emergency arrangement applies.
          </p>
          <div className="section-header" style={{ margin: '2rem auto 0' }}>
            <h2>Request a Quotation</h2>
            <p>Tell us what you need, and we will review your request and provide the applicable quotation.</p>
            <Link to="/contact?intent=quote#contact-form" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>Request a Quote</Link>
          </div>
        </div>
      </section>
    </>
  );
}
