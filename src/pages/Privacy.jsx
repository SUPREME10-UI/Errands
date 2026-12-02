import './policy.css';

export default function Privacy() {
  return (
    <div className="policy-page">
      <header className="policy-hero">
        <div className="container">
          <span className="policy-badge">Privacy &amp; data</span>
          <h1>Privacy Policy</h1>
          <p>Last updated: December 2026 &nbsp;|&nbsp; Effective: May 2026</p>
        </div>
      </header>

      <div className="policy-layout">
        <nav className="policy-toc" aria-label="Privacy policy sections">
          <h2>On this page</h2>
          <a href="#privacy-information">Information we collect</a>
          <a href="#privacy-use">How we use information</a>
          <a href="#privacy-sharing">How we share information</a>
          <a href="#privacy-retention">Data retention</a>
          <a href="#privacy-security">Data security</a>
          <a href="#privacy-cookies">Cookies &amp; tracking</a>
          <a href="#privacy-rights">Your rights</a>
          <a href="#privacy-third-parties">Third-party links</a>
          <a href="#privacy-children">Children's privacy</a>
          <a href="#privacy-changes">Policy changes</a>
          <a href="#privacy-contact">Contact us</a>
        </nav>

      <main className="policy-content">
        <div className="policy-section">
          <p>Run My Errand ("RME", "we", "us", or "our") is committed to protecting your personal information. This Privacy Policy explains what data we collect, why we collect it, how we use it, and the rights you have over your information when you use our website and services.</p>
          <p style={{ marginTop: '0.75rem' }}>By accessing <strong>runmyerrandgh.com</strong> or submitting a service enquiry, you agree to the terms set out in this policy.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-information">1. Information We Collect</h2>
          <p>We collect information you provide directly to us and information generated when you use our services:</p>
          <ul>
            <li><strong>Identity Information:</strong> Full name, email address, phone number, and, for staff, Ghana Card number.</li>
            <li><strong>Booking Details:</strong> Service type, pickup/delivery addresses, preferred date and time, special instructions.</li>
            <li><strong>Communication Data:</strong> Messages you send via our contact form, WhatsApp, or email.</li>
            <li><strong>Technical Data:</strong> Our hosting and API services may process IP address, browser and request metadata to deliver, secure and troubleshoot the website. Analytics tools are not currently configured in the app.</li>
            <li><strong>Payment Information:</strong> This website does not currently collect or process payment card details. Do not send payment credentials through website forms or messages; any payment arrangements are confirmed separately.</li>
          </ul>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-use">2. How We Use Your Information</h2>
          <p>We use your information solely for the following purposes:</p>
          <ul>
            <li>To process and fulfil your errand or service booking.</li>
            <li>To communicate booking confirmations, updates, and receipts.</li>
            <li>To respond to enquiries submitted via our contact channels.</li>
            <li>To administer staff registration and personnel records.</li>
            <li>To improve our website performance and user experience.</li>
            <li>To detect and prevent fraudulent or abusive activity.</li>
            <li>To comply with applicable Ghanaian laws and regulations.</li>
          </ul>
          <p style={{ marginTop: '0.75rem' }}>We do <strong>not</strong> sell, rent, or trade your personal data to any third parties for marketing purposes.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-sharing">3. How We Share Your Information</h2>
          <p>We only share your information in the following limited circumstances:</p>
          <ul>
            <li><strong>Our Errand Agents:</strong> Field agents receive only the minimum data needed to complete your errand (e.g., pickup address, contact number).</li>
            <li><strong>Service Providers:</strong> Providers needed to operate the service, including hosting, email delivery, Firebase Authentication and, when you request a place-name lookup, OpenStreetMap-based geocoding.</li>
            <li><strong>Legal Requirements:</strong> Where required by Ghanaian law, court order, or regulatory authority.</li>
            <li><strong>Business Transfers:</strong> In the event of a merger or acquisition, your data may be transferred as part of the business assets, with prior notice.</li>
          </ul>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-retention">4. Data Retention</h2>
          <p>We retain your personal information only for as long as necessary to fulfil the purposes described in this policy, or as required by Ghanaian law. Booking records are typically retained for up to <strong>24 months</strong> for service quality and compliance purposes. You may request deletion of your data at any time (see Section 7).</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-security">5. Data Security</h2>
          <p>We implement industry-standard technical and organizational measures to protect your personal data against unauthorized access, disclosure, alteration, or destruction. These include:</p>
          <ul>
            <li>HTTPS encryption across all pages of our website.</li>
            <li>Restricted access to personal data on a need-to-know basis.</li>
            <li>Regular review of our data handling practices.</li>
          </ul>
          <p style={{ marginTop: '0.75rem' }}>However, no method of transmission over the internet is 100% secure. We cannot guarantee absolute security but commit to responding promptly to any data breach.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-cookies">6. Cookies & Tracking</h2>
          <p>The app does not currently configure analytics cookies. Browser storage may be used for Firebase sign-in state and, when demo mode is enabled, local demo data.</p>
          <ul>
            <li><strong>Authentication storage:</strong> Maintains your Firebase sign-in session.</li>
            <li><strong>Demo-mode storage:</strong> Holds sample records in your browser when demo mode is enabled; this data is not saved to the production database.</li>
          </ul>
          <p style={{ marginTop: '0.75rem' }}>You can clear or restrict browser storage through your browser settings. Doing so may sign you out or remove demo-mode data.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-rights">7. Your Rights</h2>
          <p>You have the following rights regarding your personal data:</p>
          <ul>
            <li><strong>Access:</strong> Request a copy of the personal data we hold about you.</li>
            <li><strong>Correction:</strong> Request correction of inaccurate or incomplete data.</li>
            <li><strong>Deletion:</strong> Request that we delete your personal data ("right to be forgotten").</li>
            <li><strong>Objection:</strong> Object to the processing of your data for certain purposes.</li>
            <li><strong>Portability:</strong> Request your data in a machine-readable format.</li>
          </ul>
          <p style={{ marginTop: '0.75rem' }}>To exercise any of these rights, contact us using the details below. We will respond within <strong>14 business days</strong>.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-third-parties">8. Third-Party Links</h2>
          <p>Our website may contain links to external websites (e.g., social media profiles). We are not responsible for the privacy practices or content of those sites. We encourage you to review their respective privacy policies.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-children">9. Children's Privacy</h2>
          <p>Our services are not directed at children under the age of 16. We do not knowingly collect personal data from minors. If you believe a child has provided us with personal information, please contact us immediately and we will delete it promptly.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-changes">10. Changes to This Policy</h2>
          <p>We may update this Privacy Policy from time to time to reflect changes in our practices or applicable law. When we do, we will update the "Last Updated" date at the top of this page. We encourage you to review this policy periodically. Continued use of our services after changes constitutes acceptance of the updated policy.</p>
        </div>

        <hr className="policy-divider" />

        <div className="policy-section">
          <h2 id="privacy-contact">11. Contact Us</h2>
          <p>If you have any questions, concerns, or requests regarding this Privacy Policy or how we handle your data, please contact our Data Protection Officer:</p>
          <div className="policy-contact-box">
            <p><strong>Run My Errand (RME)</strong></p>
            <p>Email: <a href="mailto:info@runmyerrandgh.com">info@runmyerrandgh.com</a></p>
            <p>📞 Phone: <a href="tel:+233591355179">+233 591 355 179</a> &nbsp;|&nbsp; <a href="tel:+233504979620">+233 504 979 620</a></p>
            <p>Location: Ghana</p>
            <p>🐦 Social: <a href="https://twitter.com/runmyerrand08" target="_blank" rel="noopener noreferrer">@runmyerrand08</a></p>
          </div>
        </div>
      </main>
      </div>
    </div>
  );
}
