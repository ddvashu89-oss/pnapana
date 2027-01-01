'use client';
import MarketingNav from '@/components/MarketingNav';
import styles from '../Landing.module.css';

export default function About() {
  return (
    <div className={styles.container}>
      {/* Navigation */}
      <MarketingNav />


      <main className="ui-page">
        <div className="ui-banner ui-page-hero" style={{ '--banner-image': "url('/plants/interior.webp')" } as React.CSSProperties}>
          <h1>Our Story</h1>
          <p>We believe that anyone can be a plant parent with the right tools.</p>
        </div>
        <div className="ui-story"><img src="/plants/hands.webp" width="640" height="800" alt="" /><div className="ui-prose">
          <p>Pnapana started as a simple idea: what if you could have a pocket botanist that tells you exactly when to water, how much light to give, and what&apos;s wrong with your yellowing leaves?</p>
          <p>Today, we are building the ultimate premium platform for plant care. Our AI-driven diagnostic tools, hyper-local weather tracking, and community-driven explore feed are all designed to give you confidence in your indoor jungle.</p>
          <p><strong>Whether you have a single resilient Pothos or a sprawling greenhouse, Pnapana is here to help you grow.</strong></p>
        </div></div>
      </main>
    </div>
  );
}
