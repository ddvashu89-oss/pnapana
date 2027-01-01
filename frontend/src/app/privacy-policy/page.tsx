'use client';
import MarketingNav from '@/components/MarketingNav';
import styles from '../Landing.module.css';

export default function PrivacyPolicy() {
  return (
    <div className={styles.container}>
      {/* Navigation */}
      <MarketingNav />


      {/* Content */}
      <main className="ui-page is-narrow">
        <div className="ui-banner ui-page-hero" style={{ '--banner-image': "url('/plants/leaf.webp')" } as React.CSSProperties}>
          <h1>Privacy Policy</h1>
          <p>Last updated: November 13, 2026</p>
        </div>
        <div className="ui-prose">
          
          <h2>1. Introduction</h2>
          <p>
            Welcome to Pnapana. We respect your privacy and are committed to protecting your personal data. This privacy policy will inform you as to how we look after your personal data when you visit our website and use our application.
          </p>

          <h2>2. Data We Collect</h2>
          <div>
            We may collect, use, store and transfer different kinds of personal data about you which we have grouped together as follows:
            <ul>
              <li><strong>Identity Data</strong> includes first name, last name, username or similar identifier.</li>
              <li><strong>Contact Data</strong> includes email address.</li>
              <li><strong>Technical Data</strong> includes internet protocol (IP) address, your login data, browser type and version, time zone setting and location.</li>
              <li><strong>Usage Data</strong> includes information about how you use our website, app, and services (such as your plant logs and watering schedules).</li>
              <li><strong>Plant Media</strong> includes photos and notes you choose to add to plant scans, journals, and disease follow-ups.</li>
            </ul>
          </div>

          <h2>3. How We Use Your Data</h2>
          <p>
            We will only use your personal data when the law allows us to. Most commonly, we will use your personal data to provide you with the services you requested, such as sending you plant watering notifications and maintaining your digital garden.
          </p>

          <h2>4. Data Security</h2>
          <p>
            We have put in place appropriate security measures to prevent your personal data from being accidentally lost, used or accessed in an unauthorised way, altered or disclosed.
          </p>

          <h2>5. AI Processing and Service Providers</h2>
          <p>
            When you request plant identification or health analysis, the selected plant image may be sent securely to our configured AI providers, including Kindwise Plant.id and Google Gemini. We send only the information required to provide the requested analysis and do not ask customers to supply provider API keys.
          </p>

          <h2>6. Export, Retention and Deletion</h2>
          <p>
            You can download a machine-readable copy of your account, plants, journal, care, and recovery data from Settings. Account deletion has a 30-day recovery period. You may cancel during that period; after it ends, the scheduled deletion process removes your account and associated application data, subject to records we must retain for security, fraud prevention, or legal obligations.
          </p>
        </div>
      </main>
    </div>
  );
}
