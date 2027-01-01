'use client';
import { CloudDrizzle, Droplets, FlaskConical, Sprout, Sun, Thermometer } from 'lucide-react';
import styles from '../Admin.module.css';

const TOPICS = [
  { icon: Droplets, title: 'Watering', text: "Most houseplants prefer to dry out between waterings. Check the top 2-3cm of soil — overwatering, not underwatering, is the most common way plants are lost." },
  { icon: Sun, title: 'Light', text: "Bright indirect light suits most popular houseplants. Yellowing leaves often mean too much light; leggy growth usually means too little." },
  { icon: CloudDrizzle, title: 'Humidity', text: "Tropical plants like Monstera and Calathea thrive at 50-70% humidity. Grouping plants or running a humidifier helps in dry indoor air." },
  { icon: Sprout, title: 'Soil & Repotting', text: "A well-draining mix prevents root rot. Repot when roots circle the pot or poke through drainage holes — typically every 12-18 months." },
  { icon: Thermometer, title: 'Temperature', text: "Most houseplants are happiest between 18-27°C and dislike cold drafts, hot radiators, or sudden swings." },
  { icon: FlaskConical, title: 'Fertilizing', text: "Feed during the growing season every 4-6 weeks with a balanced liquid fertilizer diluted to half strength. Hold off in winter." },
];

export default function AdminCareGuide() {
  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Care Guide</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            The same reference content shown on the public site — useful when answering support messages.
          </p>
        </div>
      </div>

      <div className="ui-grid">
        {TOPICS.map(({ icon: Icon, title, text }) => (
          <section key={title} className="ui-panel">
            <h2><Icon size={18} aria-hidden="true" /> {title}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
