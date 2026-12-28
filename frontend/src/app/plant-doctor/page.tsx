'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Camera, HeartPulse, ImagePlus, ScanLine, Sprout } from 'lucide-react';
import Loader from '@/components/Loader';
import ShopPicks from '@/components/ShopPicks';
import { authFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import styles from './PlantDoctor.module.css';

type Diagnosis = {
  diagnosis: string;
  treatment: string;
  health_status: string;
  identification?: { species?: string; photo_match?: number };
  placement?: string;
};

// Send the same compressed photo format used elsewhere in the dashboard to
// the existing diagnosis API, without uploading an original multi-MB photo.
async function preparePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
      image.src = url;
    });
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo preparation unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PlantDoctor() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const hi = language === 'hi';
  const [hasUser, setHasUser] = useState(false);
  const [photo, setPhoto] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [diagnosing, setDiagnosing] = useState(false);
  const [result, setResult] = useState<Diagnosis | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!localStorage.getItem('user')) router.replace('/login');
    else setHasUser(true);
    return () => request.current?.abort();
  }, [router]);

  async function choosePhoto(file?: File) {
    if (!file) return;
    setResult(null);
    setError('');
    setPhoto('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
      setError(hi ? '12 MB से छोटी JPG, PNG या WebP फ़ोटो चुनें।' : 'Choose a JPG, PNG or WebP photo under 12 MB.');
      return;
    }
    setPreparing(true);
    try {
      setPhoto(await preparePhoto(file));
    } catch {
      setError(hi ? 'यह फ़ोटो नहीं खुल सकी। दूसरी फ़ोटो चुनें।' : 'Could not prepare this photo. Please choose another.');
    } finally {
      setPreparing(false);
    }
  }

  async function analyze() {
    if (!photo || diagnosing || preparing) return;
    const controller = new AbortController();
    request.current = controller;
    setDiagnosing(true);
    setError('');
    setResult(null);
    try {
      const response = await authFetch('diagnose_plant.php', {
        method: 'POST',
        body: JSON.stringify({ image_base64: photo }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.diagnosis) {
        throw new Error(data.message || (hi ? 'जाँच पूरी नहीं हुई। फिर कोशिश करें।' : 'Health check failed. Please try again.'));
      }
      if (!controller.signal.aborted) setResult(data);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : (hi ? 'जाँच उपलब्ध नहीं है।' : 'Diagnosis is unavailable.'));
    } finally {
      if (!controller.signal.aborted) setDiagnosing(false);
      if (request.current === controller) request.current = null;
    }
  }

  if (!hasUser) return <Loader fullScreen label={t('common.loading')} />;
  const busy = preparing || diagnosing;

  return (
    <div className={styles.container}>
      <header className={styles.heading}>
        <span className={styles.headingIcon}><HeartPulse size={28} strokeWidth={1.7} /></span>
        <div>
          <h1>{t('nav.plantDoctor')}</h1>
          <p>{hi ? 'पौधे की फ़ोटो से समस्या पहचानें और देखभाल की सलाह पाएँ।' : 'Check your plant for visible health problems and get care guidance.'}</p>
        </div>
      </header>

      <div className={styles.workspace}>
        <section className={styles.card} aria-labelledby="health-scan-heading">
          <h2 id="health-scan-heading">{hi ? 'पौधे का स्वास्थ्य जाँचें' : 'Plant health scan'}</h2>
          <div className={styles.photo}>
            {photo ? <img src={photo} alt={hi ? 'जाँच के लिए चुना पौधा' : 'Plant selected for diagnosis'} /> : <><ImagePlus size={38} strokeWidth={1.5} /><p>{hi ? 'प्रभावित पत्तियों या पौधे की साफ़ फ़ोटो जोड़ें।' : 'Add a clear photo of the affected leaves or plant.'}</p></>}
          </div>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => { void choosePhoto(event.target.files?.[0]); event.target.value = ''; }} />
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={event => { void choosePhoto(event.target.files?.[0]); event.target.value = ''; }} />
          <div className={styles.photoActions}>
            <button type="button" onClick={() => fileInput.current?.click()} disabled={busy}><ImagePlus size={18} />{hi ? 'फ़ोटो चुनें' : 'Choose photo'}</button>
            <button type="button" onClick={() => cameraInput.current?.click()} disabled={busy}><Camera size={18} />{hi ? 'कैमरा' : 'Take photo'}</button>
          </div>
          <button type="button" className={styles.primary} onClick={analyze} disabled={!photo || busy}>
            <HeartPulse size={19} />{preparing ? (hi ? 'फ़ोटो तैयार हो रही है…' : 'Preparing photo…') : diagnosing ? t('dashboard.diagnosing') : t('dashboard.analyzeHealth')}
          </button>
          {error && <p className={styles.error} role="alert">{error}</p>}
        </section>
        <section className={styles.card} aria-labelledby="diagnosis-heading" aria-busy={diagnosing}>
          <h2 id="diagnosis-heading">{hi ? 'जाँच का परिणाम' : 'Scan result'}</h2>
          {diagnosing ? <div className={styles.empty} role="status"><Loader label={t('dashboard.diagnosing')} /></div> : result ? (
            <div className={styles.result} role="status">
              <span className={result.health_status === 'healthy' ? styles.healthy : styles.attention}>
                {result.health_status === 'healthy' ? (hi ? 'कोई स्पष्ट समस्या नहीं' : 'No clear issue seen') : (hi ? 'संभावित समस्या' : 'Possible issue')}
              </span>
              <h3>{result.diagnosis}</h3>
              <h4>{t('dashboard.treatmentPlan')}</h4>
              <p>{result.treatment}</p>
              <h4>{hi ? 'पौधे की संभावित पहचान' : 'Possible plant identification'}</h4>
              <p>{result.identification?.species ? `${result.identification.species}${typeof result.identification.photo_match === 'number' ? ` (${Math.round(result.identification.photo_match * 100)}% photo match)` : ''}` : (hi ? 'इस फ़ोटो से पुष्टि नहीं हुई।' : 'Not confirmed from this photo.')}</p>
              {result.placement && <><h4>{hi ? 'कहाँ रखें' : 'Placement guidance'}</h4><p>{result.placement}</p></>}
              <p className={styles.note}>{hi ? 'फ़ोटो आधारित सलाह की पुष्टि पौधे को देखकर करें।' : 'Check your plant in person before relying on a photo-based diagnosis.'}</p>
              <ShopPicks
                compact
                limit={3}
                title={result.health_status === 'healthy' ? 'Keep it healthy' : 'Supplies that may help'}
                note="Follow the care steps above first. Only buy what matches what you see on your plant."
                q={result.health_status === 'healthy' ? 'monitoring routine care' : `${result.diagnosis} ${result.treatment}`}
                more="/shop/?view=finder"
              />
            </div>
          ) : <div className={styles.empty}><Sprout size={38} strokeWidth={1.4} /><p>{hi ? 'फ़ोटो की जाँच के बाद परिणाम यहाँ दिखेगा।' : 'Your results will appear here after a health scan.'}</p></div>}
        </section>
      </div>
      <div className={styles.tools}>
        <Link href="/shop/?view=finder"><Sprout size={24} /><span><strong>{hi ? 'देखभाल का सामान' : 'Find care supplies'}</strong><small>{hi ? 'ज़रूरत के अनुसार चुनें।' : 'Choose supplies by space and task.'}</small></span><ArrowUpRight size={18} /></Link>
        <Link href="/dashboard?action=scan"><ScanLine size={24} /><span><strong>{hi ? 'पौधे की पहचान करें' : 'Identify a plant'}</strong><small>{hi ? 'नई प्रजाति पहचानें और बगीचे में जोड़ें।' : 'Identify a species and add it to your garden.'}</small></span><ArrowUpRight size={18} /></Link>
        <Link href="/dashboard#garden"><Sprout size={24} /><span><strong>{hi ? 'सहेजे गए पौधे' : 'Scan a garden plant'}</strong><small>{hi ? 'किसी पौधे की स्कैन हिस्ट्री में जाँच सहेजें।' : 'Open a saved plant to keep its health scan history.'}</small></span><ArrowUpRight size={18} /></Link>
      </div>
    </div>
  );
}
