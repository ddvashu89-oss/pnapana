'use client';
import Link from 'next/link';
import { CloudDrizzle, Droplets, FlaskConical, Sprout, Sun, Thermometer } from 'lucide-react';
import MarketingNav from '@/components/MarketingNav';
import styles from '../Landing.module.css';

const TOPICS = [
  {
    icon: Droplets,
    title: 'Watering',
    text: "Most houseplants prefer to dry out between waterings. Check the top 2-3cm of soil with a finger — if it's dry, it's time to water. Overwatering, not underwatering, is the most common way plants are lost."
  },
  {
    icon: Sun,
    title: 'Light',
    text: "Bright indirect light suits the majority of popular houseplants — near a window but out of direct midday sun. Yellowing leaves often mean too much light; leggy, sparse growth usually means too little."
  },
  {
    icon: CloudDrizzle,
    title: 'Humidity',
    text: "Tropical plants like Monstera and Calathea thrive at 50-70% humidity. Grouping plants together, using a pebble tray, or running a small humidifier all help in dry indoor air."
  },
  {
    icon: Sprout,
    title: 'Soil & Repotting',
    text: "A well-draining potting mix prevents root rot. Repot when roots start circling the bottom of the pot or poking through drainage holes — typically every 12-18 months for actively growing plants."
  },
  {
    icon: Thermometer,
    title: 'Temperature',
    text: "Most houseplants are happiest between 18-27°C and dislike cold drafts, hot radiators, or sudden swings. Keep plants away from exterior doors and AC vents."
  },
  {
    icon: FlaskConical,
    title: 'Fertilizing',
    text: "Feed during the growing season (spring-summer) every 4-6 weeks with a balanced liquid fertilizer diluted to half strength. Hold off in winter, when most plants rest."
  },
];

export default function CareGuide() {
  return (
    <div className={styles.container}>
      <MarketingNav />


      <main className="ui-page">
        <div className="ui-banner ui-page-hero" style={{ '--banner-image': "url('/plants/fiddle.webp')" } as React.CSSProperties}>
          <h1>Plant Care Guide</h1>
          <p>The essentials every plant parent should know — no account required.</p>
        </div>
        <div className="ui-grid">
          {TOPICS.map(({ icon: Icon, title, text }) => (
            <section key={title} className="ui-panel">
              <h2><Icon size={18} aria-hidden="true" /> {title}</h2>
              <p>{text}</p>
            </section>
          ))}
        </div>

        <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
          <p>Want a care plan personalized to your exact plants, with reminders and AI diagnostics?</p>
          <Link href="/login" className={styles.primaryCta}>Get Started for Free</Link>
        </div>
      </main>
    </div>
  );
}
