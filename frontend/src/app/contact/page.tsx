'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { AtSign, Mail } from 'lucide-react';
import MarketingNav from '@/components/MarketingNav';
import { getApiUrl } from '@/lib/api';
import styles from '../Landing.module.css';

const CATEGORIES = [
  { id: 'general', label: 'General Inquiry' },
  { id: 'support', label: 'Support' },
  { id: 'feedback', label: 'Feedback' },
];

export default function Contact() {
  const [category, setCategory] = useState('general');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ status: 'success' | 'error', message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setResult(null);

    try {
      const res = await fetch(getApiUrl('submit_contact.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, category, subject, message })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setResult({ status: 'success', message: data.message });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      } else {
        setResult({ status: 'error', message: data.message || 'Something went wrong. Please try again.' });
      }
    } catch (err) {
      console.error(err);
      setResult({ status: 'error', message: 'Failed to connect to the server. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Navigation */}
      <MarketingNav />


      {/* Content */}
      <main className="ui-page">
        <div className="ui-banner ui-page-hero" style={{ '--banner-image': "url('/plants/hands.webp')" } as React.CSSProperties}>
          <h1>Get in Touch</h1>
          <p>Have questions about your plants or the app? We&apos;re here to help.</p>
        </div>
        <div className={styles.contactGrid}>

          {/* Form */}
          <motion.div
            className={styles.contactFormCard}
          >
            <div className={styles.categoryTabs}>
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  className={`${styles.categoryTab} ${category === cat.id ? styles.categoryTabActive : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  {category === cat.id && (
                    <motion.div layoutId="contactCategoryPill" className={styles.categoryTabPill} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} />
                  )}
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {result && (
              <div className={`${styles.contactFormMessage} ${result.status === 'success' ? styles.contactFormSuccess : styles.contactFormError}`}>
                {result.message}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className={styles.contactFormRow}>
                <div className={styles.contactFormGroup}>
                  <label htmlFor="contact-name">Name</label>
                  <input id="contact-name" type="text" required value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
                </div>
                <div className={styles.contactFormGroup}>
                  <label htmlFor="contact-email">Email</label>
                  <input id="contact-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
                </div>
              </div>

              <div className={styles.contactFormGroup}>
                <label htmlFor="contact-subject">Subject</label>
                <input id="contact-subject" type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="What's this about?" />
              </div>

              <div className={styles.contactFormGroup}>
                <label htmlFor="contact-message">Message</label>
                <textarea id="contact-message" required rows={5} value={message} onChange={e => setMessage(e.target.value)} placeholder="Tell us more..." />
              </div>

              <button type="submit" className={styles.contactSubmitBtn} disabled={isSubmitting}>
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </motion.div>

          <div className={styles.contactSidebar}>
            <div className="ui-panel">
              <h2><Mail size={18} aria-hidden="true" /> Email Us</h2>
              <p><a href="mailto:support@pnapana.com">support@pnapana.com</a></p>
              <p>We typically respond within 24 hours.</p>
            </div>
            <div className="ui-panel">
              <h2><AtSign size={18} aria-hidden="true" /> Social Media</h2>
              <p>@pnapana_app</p>
              <p>Follow us on Instagram for daily plant tips.</p>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
