'use client';
import MarketingNav from '@/components/MarketingNav';
import styles from '../Landing.module.css';

export default function TermsOfService() {
  return (
    <div className={styles.container}>
      {/* Navigation */}
      <MarketingNav />


      {/* Content */}
      <main className="ui-page is-narrow">
        <div className="ui-banner ui-page-hero" style={{ '--banner-image': "url('/plants/land.webp')" } as React.CSSProperties}>
          <h1>Terms of Service</h1>
          <p>Last updated: August 14, 2026</p>
        </div>
        <div className="ui-prose">
          
          <h2>1. Agreement to Terms</h2>
          <p>
            By accessing or using Pnapana, you agree to be bound by these Terms of Service. If you disagree with any part of the terms, you may not access the service.
          </p>

          <h2>2. Use License</h2>
          <p>
            Permission is granted to temporarily download one copy of the materials (information or software) on Pnapana&apos;s website for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title.
          </p>

          <h2>3. User Accounts</h2>
          <p>
            When you create an account with us, you must provide information that is accurate, complete, and current at all times. Failure to do so constitutes a breach of the Terms, which may result in immediate termination of your account on our Service.
          </p>

          <h2>4. Disclaimer</h2>
          <p>
            The materials on Pnapana&apos;s website are provided on an &lsquo;as is&rsquo; basis. Pnapana makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights. We do not guarantee your plants will survive, although we try our best to help!
          </p>
        </div>
      </main>
    </div>
  );
}
