import { useState } from 'react';
import { Link } from 'react-router-dom';
import './about.css';

const missionAndVision = [
  {
    title: 'Our Mission',
    description: 'To provide dependable, convenient and well-coordinated services that make everyday responsibilities easier for individuals, families and businesses.'
  },
  {
    title: 'Our Vision',
    description: 'To become a trusted, professionally structured and internationally recognised service company, connecting people to dependable assistance and practical solutions wherever they are.'
  }
];

const coreValues = [
  {
    title: 'Integrity',
    description: 'We value honesty, transparency and responsible conduct.'
  },
  {
    title: 'Reliability',
    description: 'We take assigned responsibilities seriously.'
  },
  {
    title: 'Accountability',
    description: 'We believe in clear communication and responsible service delivery.'
  },
  {
    title: 'Excellence',
    description: 'We strive to improve the quality and consistency of our work.'
  },
  {
    title: 'Convenience',
    description: "We seek practical ways to simplify our clients' responsibilities."
  },
  {
    title: 'Service',
    description: 'We believe meaningful service should create value for people and communities.'
  }
];

const faqData = [
  {
    question: 'What is Run My Errand?',
    answer: 'Run My Errand is a Ghana-based service company offering personal errands, corporate support, property coordination, documentation assistance and diaspora support.'
  },
  {
    question: 'Where does RME operate?',
    answer: 'Our operations are based in Ghana. Service availability depends on the location and nature of the assignment.'
  },
  {
    question: 'Can someone living abroad use RME?',
    answer: 'Yes. We support clients living abroad who require on-ground assistance and coordination in Ghana.'
  },
  {
    question: 'How do I request a service?',
    answer: 'You can submit an enquiry through our website, contact us by telephone or WhatsApp, or email us.'
  },
  {
    question: 'How much do your services cost?',
    answer: 'Pricing depends on the nature, location and requirements of each assignment. We provide quotations before work begins.'
  },
  {
    question: 'Do you offer monthly corporate support?',
    answer: "Yes. We can discuss recurring and monthly arrangements based on your organisation's requirements."
  },
  {
    question: 'Do you manage properties?',
    answer: 'We offer property support and coordination services, including inspections, tenant communication, maintenance coordination and house management support. The scope is agreed with each client.'
  },
  {
    question: 'Do you handle urgent errands?',
    answer: 'Urgent requests may be considered depending on availability, location and feasibility. Additional charges may apply and will be communicated before confirmation.'
  },
  {
    question: 'How do I know my assignment has been completed?',
    answer: 'We provide agreed updates and confirmation of completion. Depending on the assignment, this may include photographs, receipts or other supporting information where appropriate.'
  },
  {
    question: 'Do you make purchases on behalf of clients?',
    answer: 'Yes. We can source and purchase requested items subject to availability, client approval and agreed payment arrangements.'
  },
  {
    question: 'Can I engage RME for a one-time assignment?',
    answer: 'Yes. We consider both one-time and recurring assignments.'
  },
  {
    question: 'Do you guarantee the outcome of documentation or official applications?',
    answer: 'No. RME assists with coordination and administrative follow-ups but does not guarantee approval by third-party institutions or government authorities.'
  }
];

export default function About() {
  const [activeFaq, setActiveFaq] = useState(0);

  return (
    <>
      <section className="trusted">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span>About Us</span>
            <h1>Who We Are</h1>
            <p style={{ marginBottom: '1rem' }}>Run My Errand (RME) is a Ghana-based service company providing personal assistance, corporate support, property coordination and practical errand solutions.</p>
            <p style={{ marginBottom: '1rem' }}>We exist to make everyday responsibilities easier by helping individuals and organisations manage tasks that require time, attention and reliable coordination.</p>
            <p style={{ marginBottom: '1rem' }}>We recognise that people have busy schedules, businesses have operational demands and clients living abroad often need dependable support on the ground in Ghana.</p>
            <p>RME brings these needs together through practical service delivery, coordination and a commitment to accountability.</p>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="container">
          <div className="section-header" style={{ marginBottom: '2.5rem' }}>
            <span>Our Story</span>
            <h2>Built to Make Everyday Responsibilities Easier.</h2>
            <p style={{ marginBottom: '1rem' }}>Run My Errand was established from a simple but meaningful idea: everyday responsibilities should not become unnecessary burdens.</p>
            <p style={{ marginBottom: '1rem' }}>What began as a God-given vision to make errands easier is developing into a broader service company designed to support individuals, families, businesses and property owners.</p>
            <p style={{ marginBottom: '1rem' }}>Our ambition is to build an organised company with the people, systems and partnerships necessary to deliver dependable services at scale.</p>
            <p>We are building RME with the future in mind.</p>
          </div>

          <div className="features-grid">
            {missionAndVision.map((item) => (
              <div key={item.title} className="card feature-card">
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="why-us">
        <div className="container">
          <div className="section-header">
            <span>What Guides Us</span>
            <h2>Our Core Values</h2>
          </div>

          <div className="features-grid">
            {coreValues.map((value) => (
              <div key={value.title} className="card feature-card">
                <h3>{value.title}</h3>
                <p>{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="about-faq" id="faq">
        <div className="container about-faq-layout">
          <div className="about-faq-intro">
            <span className="about-faq-eyebrow">Frequently Asked Questions</span>
            <h2>Need to know more?</h2>
            <p>Find clear answers about our services, coverage, pricing and how to make a request.</p>
            <Link to="/contact" className="btn btn-primary about-faq-cta">Ask Us Something Else</Link>
          </div>

          <div className="about-faq-list">
            {faqData.map((faq, index) => {
              const isOpen = activeFaq === index;
              return (
                <article className={`about-faq-item ${isOpen ? 'active' : ''}`} key={faq.question}>
                  <button
                    type="button"
                    className="about-faq-question"
                    aria-expanded={isOpen}
                    aria-controls={`about-faq-answer-${index}`}
                    onClick={() => setActiveFaq(isOpen ? null : index)}
                  >
                    <span>{faq.question}</span>
                    <span className="about-faq-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                    </span>
                  </button>
                  <div
                    id={`about-faq-answer-${index}`}
                    className="about-faq-answer"
                    role="region"
                  >
                    <p>{faq.answer}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="trusted" id="rme-foundation">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span>RME Foundation</span>
            <h2>Grateful Heart, Giving Hands.</h2>
            <p style={{ marginBottom: '1rem' }}>Run My Errand believes that business growth should also create opportunities to support communities.</p>
            <p style={{ marginBottom: '1rem' }}>The RME Foundation represents our commitment to giving back and contributing to meaningful community support initiatives.</p>
            <p style={{ marginBottom: '1rem' }}>RME dedicates 5% of its annual net profit to community support initiatives through the RME Foundation.</p>
            <p>This commitment reflects our gratitude and our belief that success should extend beyond business.</p>
            <Link to="/contact" className="btn btn-primary" style={{ marginTop: '2rem' }}>Contact Run My Errand</Link>
          </div>
        </div>
      </section>
    </>
  );
}
