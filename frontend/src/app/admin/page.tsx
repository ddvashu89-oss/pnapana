'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Droplets, Globe, Mail } from 'lucide-react';
import Loader from '@/components/Loader';
import { adminFetchJson } from '@/lib/adminApi';
import styles from './Admin.module.css';

type Stats = {
  total_users: number;
  total_plants: number;
  thriving_plants: number;
  needs_water_plants: number;
  total_posts: number;
  open_messages: number;
  system_health: number;
};

type Activity = { type: string; message: string; created_at: string; status: string };

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setIsLoading(true);
    setError('');
    adminFetchJson('admin_get_stats.php')
      .then(data => {
        setStats(data.stats);
        setActivity(data.activity);
      })
      .catch(err => setError(err.message || 'Failed to load dashboard stats.'))
      .finally(() => setIsLoading(false));
  }

  useEffect(load, []);

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Dashboard Overview</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Real-time snapshot of the whole platform.</p>
        </div>
      </div>

      {isLoading ? (
        <Loader label="Loading..." />
      ) : error ? (
        <div className={styles.errorState}>
          <p className={styles.errorMessage}>{error}</p>
          <button className={styles.retryBtn} onClick={load}>Retry</button>
        </div>
      ) : stats && (
        <>
          <header className="ui-banner" style={{ '--banner-image': "url('/plants/jungle.webp')" } as React.CSSProperties}>
            <div>
              <h2 style={{ fontSize: 'clamp(40px, 6vw, 68px)', lineHeight: 1, color: '#fff' }}>{stats.total_plants}</h2>
              <p>plants in the care of {stats.total_users} {stats.total_users === 1 ? 'grower' : 'growers'}. Collection health {stats.system_health}%.</p>
            </div>
            <div className="ui-banner-actions">
              <Link href="/admin/analytics">View analytics</Link>
              <Link href="/admin/users">Manage users</Link>
            </div>
          </header>

          <div className={styles.overviewGrid}>
            <section className={styles.queue} aria-labelledby="attention-title">
              <h2 id="attention-title">Needs your attention</h2>
              {[
                { href: '/admin/messages', icon: Mail, count: stats.open_messages, label: 'Unread messages' },
                { href: '/admin/plants', icon: Droplets, count: stats.needs_water_plants, label: 'Plants that need water' },
                { href: '/admin/community', icon: Globe, count: stats.total_posts, label: 'Community posts to moderate' },
              ].map(({ href, icon: Icon, count, label }) => (
                <Link key={href} href={href} className={styles.queueItem}>
                  <span><Icon size={20} aria-hidden="true" /></span>
                  <strong>{count}</strong>
                  {label}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </section>

            <section className={styles.tableContainer} aria-labelledby="activity-title">
              <div className={styles.tableHeader}><h3 id="activity-title">Recent Activity</h3></div>
              <ol className={styles.feed}>
                {activity.map((a, i) => (
                  <li key={i}>
                    <div><strong>{a.message}</strong><span>{a.type} · {new Date(a.created_at).toLocaleString()}</span></div>
                    <span className={`${styles.badge} ${a.status === 'Success' ? styles.active : styles.inactive}`}>{a.status}</span>
                  </li>
                ))}
                {activity.length === 0 && <li>No recent activity.</li>}
              </ol>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
