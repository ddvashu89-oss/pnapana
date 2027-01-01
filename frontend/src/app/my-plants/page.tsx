'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Camera, Check, CircleHelp, Droplets, Plus } from 'lucide-react';
import { authFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { CareKind, formatDay, indiaDay, useDaily } from '@/lib/daily';
import { CarePlant, careStatus, Soil, soilDecision, speciesInfo, SYMPTOMS, weatherAdvice } from '@/lib/plantCare';
import Modal from '@/components/daily/Modal';
import { DayLine, PopularPlants, useSky } from '@/components/daily/Today';
import styles from '@/components/daily/daily.module.css';

type View = { plant?: CarePlant; step: 'plant' | 'soil' | 'decision' | 'record' | 'choose' | 'help' | 'advice'; soil?: Soil; symptom?: number };

export default function MyPlantsPage() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [db, update] = useDaily();
  const { sky } = useSky();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [plants, setPlants] = useState<CarePlant[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<View | null>(null);
  const today = indiaDay();

  const load = useCallback(() => {
    setFailed(false);
    authFetch('get_plants.php').then(r => r.json()).then(data => {
      if (data.status !== 'success') throw new Error();
      setPlants(data.plants);
    }).catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    const user = !!localStorage.getItem('user');
    setSignedIn(user);
    if (user) load();
    if (new URLSearchParams(window.location.search).has('help')) setView({ step: 'help' });
  }, [load]);
  if (signedIn === null || !db) return <div className={styles.page} />;

  const log = db.careLog ?? [];
  const labels: Record<CareKind, string> = {
    watered: tr('Watered', 'पानी दिया'), fed: tr('Fed', 'खाद दी'), repot: tr('Repotted', 'गमला बदला'),
    wet: tr('Wet soil, skipped water', 'गीली मिट्टी, पानी नहीं दिया'), moist: tr('Moist soil, skipped water', 'नम मिट्टी, पानी नहीं दिया'), pending: tr('Check later', 'बाद में देखें'),
  };
  const statusOf = (p: CarePlant) => careStatus(p, today, log, sky);
  const statusText = (p: CarePlant) => {
    const q = statusOf(p);
    return q.due ? tr('Check soil', 'मिट्टी देखें') : `${tr('Next check', 'अगली जाँच')} · ${formatDay(q.next, hi, { day: 'numeric', month: 'short' })}`;
  };
  const sorted = [...(plants ?? [])].sort((a, b) => Number(statusOf(b).due) - Number(statusOf(a).due));
  const close = () => { setView(null); setError(''); };

  const record = async (plant: CarePlant, kind: CareKind) => {
    setError('');
    if (kind === 'watered') {
      // The account keeps the official watering date; the note below stays on this device.
      setBusy(true);
      try {
        const data = await authFetch('water_plant.php', { method: 'POST', body: JSON.stringify({ id: Number(plant.id) }) }).then(r => r.json());
        if (data.status !== 'success') throw new Error(data.message);
        window.dispatchEvent(new Event('pnapana:rewards'));
        load();
      } catch {
        setError(tr('Could not save the watering. Please try again.', 'पानी दर्ज नहीं हुआ। फिर कोशिश करें।'));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    update(d => { d.careLog = [{ uid: Date.now(), plantId: Number(plant.id), name: plant.name, date: today, kind }, ...(d.careLog ?? [])].slice(0, 300); });
    close();
  };

  const history = (id?: number, limit = 6) => {
    const entries = log.filter(e => !id || e.plantId === id).slice(0, limit);
    if (!entries.length) return null;
    return (
      <section className={styles.logbook}>
        <h3>{tr('Care history', 'देखभाल का रिकॉर्ड')}</h3>
        {entries.map(e => (
          <div key={e.uid} className={styles.log}>
            <div><small>{formatDay(e.date, hi)}</small><b>{e.name}</b> · {labels[e.kind]}</div>
            <button type="button" className={styles.danger} onClick={() => update(d => { d.careLog = (d.careLog ?? []).filter(x => x.uid !== e.uid); })}>{tr('Remove', 'हटाएँ')}</button>
          </div>
        ))}
      </section>
    );
  };

  const photo = (p: CarePlant) => p.image_url ? <img className={styles.snapshot} src={p.image_url} alt="" loading="lazy" /> : <span className={styles.sprig} aria-hidden="true">{p.name[0]}</span>;

  const dialog = () => {
    if (!view) return null;
    const p = view.plant;
    const props = { closeLabel: tr('Close', 'बंद करें'), onClose: close };
    if (view.step === 'choose') return (
      <Modal title={tr('Which plant?', 'कौन सा पौधा?')} {...props}>
        {sorted.map(x => <button key={x.id} type="button" className={styles.option} onClick={() => setView({ plant: x, step: 'help' })}>{x.name}</button>)}
        <button type="button" className={styles.option} onClick={() => setView({ step: 'help' })}>{tr('Another plant', 'दूसरा पौधा')}</button>
      </Modal>
    );
    if (view.step === 'help') return (
      <Modal title={tr('Plant help', 'पौधे की मदद')} {...props}>
        {SYMPTOMS.map((s, i) => <button key={i} type="button" className={styles.option} onClick={() => setView({ plant: p, step: 'advice', symptom: i })}>{tr(...s.title)}</button>)}
      </Modal>
    );
    if (view.step === 'advice') return (
      <Modal title={tr('What to check', 'क्या देखें')} {...props}>
        <p>{tr(...SYMPTOMS[view.symptom!].advice)}</p>
        <p className={styles.minor}>{tr('These are possible causes, not a diagnosis.', 'ये संभावित कारण हैं, पक्की जाँच नहीं।')}</p>
        <div className={styles.actions}>
          {p && <button type="button" className={styles.primary} onClick={() => setView({ plant: p, step: 'soil' })}>{tr('Check soil', 'मिट्टी देखें')}</button>}
          <Link href="/plant-doctor" className={styles.link}>{tr('Scan a photo in Plant Doctor', 'प्लांट डॉक्टर में फ़ोटो जाँचें')}</Link>
        </div>
      </Modal>
    );
    if (!p) return null;
    const q = statusOf(p);
    const overview = <div className={styles.specimen}>{photo(p)}<div><strong>{p.name}</strong><small>{p.species}</small></div></div>;
    if (view.step === 'soil') return (
      <Modal title={tr('How’s the soil?', 'मिट्टी कैसी है?')} {...props}>
        {overview}
        <p>{q.group === 'dry' ? tr('Use a clean wooden stick near the pot edge to check deeper moisture.', 'किनारे पर लकड़ी की साफ़ डंडी से गहराई की नमी देखें।') : tr('Feel 2–3 cm below the surface, near the edge of the pot.', 'गमले के किनारे सतह से 2–3 सेमी नीचे मिट्टी छूकर देखें।')}</p>
        {([['dry', tr('Dry near the surface', 'ऊपर से सूखी')], ...(q.group === 'dry' ? [['through', tr('Dry all the way through', 'गहराई तक सूखी')]] : []), ['moist', tr('Slightly moist', 'हल्की नम')], ['wet', tr('Very wet or soggy', 'बहुत गीली')]] as [Soil, string][])
          .map(([value, label]) => <button key={value} type="button" className={styles.option} onClick={() => setView({ plant: p, step: 'decision', soil: value })}>{label}</button>)}
      </Modal>
    );
    if (view.step === 'decision') {
      const result = soilDecision(p, view.soil!, today, log, sky, hi);
      return (
        <Modal title={result.title} {...props}>
          <p>{result.text}</p>
          <div className={styles.callout}>{weatherAdvice(p, sky, hi)}</div>
          {error && <p role="alert" className={styles.danger}>{error}</p>}
          <div className={styles.actions}>
            {result.kind === 'again'
              ? <button type="button" className={styles.primary} onClick={() => setView({ plant: p, step: 'soil' })}>{tr('Check again', 'फिर जाँचें')}</button>
              : <button type="button" className={styles.primary} disabled={busy} onClick={() => record(p, result.kind as CareKind)}>{result.kind === 'watered' ? tr('I watered it', 'पानी दिया') : tr('Save check', 'जाँच सेव करें')}</button>}
            {(result.kind === 'watered' || result.kind === 'again') && <button type="button" className={styles.link} onClick={() => record(p, 'pending')}>{tr('Check later', 'बाद में देखें')}</button>}
          </div>
        </Modal>
      );
    }
    if (view.step === 'record') return (
      <Modal title={tr('Log care', 'देखभाल दर्ज करें')} {...props}>
        {overview}
        {error && <p role="alert" className={styles.danger}>{error}</p>}
        {(['watered', 'fed', 'repot'] as CareKind[]).map(kind => <button key={kind} type="button" className={styles.option} disabled={busy} onClick={() => record(p, kind)}>{labels[kind]}</button>)}
      </Modal>
    );
    const tip = speciesInfo(p.species) ?? speciesInfo(p.name);
    return (
      <Modal title={tr('Plant care', 'देखभाल')} {...props}>
        {overview}
        <div className={styles.callout}><b>{statusText(p)}</b><br />{weatherAdvice(p, sky, hi)}</div>
        {tip && <p>{tr(...tip.tip)}</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => setView({ plant: p, step: 'soil' })}><Droplets size={18} aria-hidden="true" />{tr('Check soil', 'मिट्टी देखें')}</button>
          <button type="button" className={styles.link} onClick={() => setView({ plant: p, step: 'help' })}>{tr('Plant help', 'पौधे की मदद')}</button>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.link} onClick={() => setView({ plant: p, step: 'record' })}>{tr('Log care', 'देखभाल लिखें')}</button>
          <Link className={styles.link} href="/journal"><Camera size={16} aria-hidden="true" />{tr('Photo or note', 'फ़ोटो या नोट')}</Link>
          <Link className={styles.link} href={`/plant?id=${p.id}`}>{tr('Full plant page', 'पौधे का पूरा पेज')}</Link>
        </div>
        {history(Number(p.id), 4)}
      </Modal>
    );
  };

  return (
    <div className={`${styles.page} ${styles.gardenPage}`}>
      <div className={styles.sectionHead}>
        <h1>{tr('My plants', 'मेरे पौधे')}</h1>
        <Link href={signedIn ? '/dashboard?action=scan' : '/login?mode=signup'} className={styles.link}><Plus size={17} aria-hidden="true" />{tr('Add plant', 'पौधा जोड़ें')}</Link>
      </div>
      <DayLine />
      {!signedIn ? <p className={styles.minor}>{tr('Choose a plant below or add another variety.', 'नीचे से पौधा चुनें या कोई और जोड़ें।')} <Link href="/login" className={styles.link}>{tr('Sign in', 'साइन इन')}</Link></p>
        : failed ? <p role="alert">{tr('Could not load your plants.', 'पौधे लोड नहीं हुए।')} <button type="button" className={styles.link} onClick={load}>{tr('Retry', 'फिर कोशिश करें')}</button></p>
        : plants === null ? <p className={styles.minor} role="status">{tr('Loading your plants…', 'पौधे लोड हो रहे हैं…')}</p>
        : <div className={styles.collection}>
            {sorted.map(p => (
              <button key={p.id} type="button" className={styles.plantRow} onClick={() => setView({ plant: p, step: 'plant' })}>
                {photo(p)}
                <span className={styles.brief}><strong>{p.name}</strong><small>{p.species}</small></span>
                <span className={`${styles.state} ${statusOf(p).due ? styles.due : ''}`}>{statusOf(p).due ? <Droplets size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}{statusText(p)}</span>
              </button>
            ))}
          </div>}
      {(!signedIn || plants?.length === 0) && <PopularPlants signedIn={signedIn} />}
      <div className={styles.actions}>
        <button type="button" className={styles.link} onClick={() => setView({ step: sorted.length ? 'choose' : 'help' })}><CircleHelp size={17} aria-hidden="true" />{tr('Plant help', 'पौधे की मदद')}</button>
        <Link href={signedIn ? '/dashboard?action=scan' : '/login?mode=signup'} className={styles.link}><Camera size={17} aria-hidden="true" />{tr('Add photo', 'फ़ोटो जोड़ें')}</Link>
      </div>
      {history()}
      {dialog()}
    </div>
  );
}
