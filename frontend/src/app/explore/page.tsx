'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { staggerContainer, fadeInUp } from '@/lib/motion';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import Loader from '@/components/Loader';
import PlantPhoto from '@/components/PlantPhoto';
import { getApiUrl } from '@/lib/api';
import styles from './Explore.module.css';

export default function Explore() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [user, setUser] = useState<{ id: number, name: string } | null>(null);
  const [plants, setPlants] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const loadPlants = useCallback(async () => {
    setIsLoading(true); setLoadError(false);
    try {
      const response = await fetch(getApiUrl('get_all_plants.php'));
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !Array.isArray(data.plants)) throw new Error('Feed unavailable');
      setPlants(data.plants);
    } catch { setLoadError(true); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(storedUser));
    
    void loadPlants();
  }, [router, loadPlants]);

  if (!user) return <Loader fullScreen label={t('common.loading')} />;

  const filteredPlants = plants.filter(plant => `${plant.name || ''} ${plant.species || ''}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()));
  const featuredPlant = filteredPlants[0] || null;
  const gridPlants = filteredPlants.slice(1);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>{t('explore.title')}</h1>
        <p className={styles.subtitle}>{t('explore.subtitle')}</p>

        <div className={styles.searchBar}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input type="search" aria-label={t('explore.searchPlaceholder')} value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder={t('explore.searchPlaceholder')} />
        </div>
      </header>

      <main className={styles.content}>

        <div className={styles.categories}>
          <button className={styles.catBtn} onClick={() => router.push('/shop')}>{language === 'hi' ? 'बागवानी की दुकान' : 'Shop garden supplies'} ↗</button>
          <button className={`${styles.catBtn} ${styles.active}`}>{t('explore.allUploads')}</button>
        </div>

        {loadError && <div role="alert" className={styles.emptyState}><p>{language === 'hi' ? 'पौधे लोड नहीं हो पाए। दोबारा कोशिश करें।' : 'Could not load community plants. Please retry.'}</p><button type="button" className={styles.catBtn} onClick={loadPlants}>{language === 'hi' ? 'दोबारा कोशिश करें' : 'Retry'}</button></div>}
        {isLoading ? (
          <div style={{ marginTop: '3rem' }}><Loader label={t('explore.loading')} /></div>
        ) : loadError ? null : filteredPlants.length === 0 ? (
          <div className={styles.emptyState}>
            <p>{searchQuery ? t('explore.noSearchResults') : t('explore.emptyLine1')}</p>
            {!searchQuery && <p>{t('explore.emptyLine2')}</p>}
          </div>
        ) : (
          <>
            {featuredPlant && (
              <motion.section
                className={styles.featured}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <div className={styles.featuredCard}>
                  <PlantPhoto key={featuredPlant.id} src={featuredPlant.image_url} name={featuredPlant.name} eager />
                  <div className={styles.featuredContent}>
                    <span className={styles.featuredTag}>{t('explore.communityPlant')}</span>
                    <h2>{featuredPlant.name}</h2>
                    <p>{featuredPlant.species || t('explore.beautifulPlant')}</p>
                  </div>
                </div>
              </motion.section>
            )}

            {gridPlants.length > 0 && (
              <motion.section
                className={styles.masonryGrid}
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
              >
                {gridPlants.map((plant: any) => (
                  <motion.div key={plant.id} className={styles.gridItem} variants={fadeInUp}>
                    <PlantPhoto src={plant.image_url} name={plant.name} />
                    <div className={styles.itemOverlay}>
                      <p>{plant.name}</p>
                    </div>
                  </motion.div>
                ))}
              </motion.section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
