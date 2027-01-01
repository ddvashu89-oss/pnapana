'use client';
import { CareHero, DayLine, MomentsRow, PopularPlants } from '@/components/daily/Today';
import daily from '@/components/daily/daily.module.css';
import { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Droplets, Compass, HeartPulse, FlaskConical, ScanLine, Sprout, ArrowUpRight, Globe, Sun, Heart, Sparkles, Plane, BookOpen, ArrowRight, CircleAlert, CircleCheck, Clock3, RefreshCw, Leaf, ChevronDown, Trash2 } from 'lucide-react';
import WeatherCard from '@/components/WeatherCard';
import { useWeather } from '@/lib/hooks/useWeather';
import { getWeatherSnapshot } from '@/lib/weatherStore';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import Loader from '@/components/Loader';
import PlantSetupWizard, { PlantSetupValues, SetupPlant } from '@/components/PlantSetupWizard';
import PlantIdentificationWizard, { ConfirmedPlantIdentification } from '@/components/PlantIdentificationWizard';
import { authFetch } from '@/lib/api';
import styles from './Home.module.css';
import { gardenHealth, type HealthCategory } from './dashboardHealth';

export default function Home() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [user, setUser] = useState<{ id: number, name: string, token?: string } | null>(null);
  const [plants, setPlants] = useState<any[]>([]);
  const [plantsLoading, setPlantsLoading] = useState(true);
  const [plantsError, setPlantsError] = useState(false);
  const plantsRequest = useRef(0);
  const [showMore, setShowMore] = useState(false);
  // Links such as /dashboard#garden point inside the folded section.
  useEffect(() => { if (window.location.hash) setShowMore(true); }, []);
  useEffect(() => {
    if (showMore && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [showMore]);
  const [showAllCare, setShowAllCare] = useState(false);
  const [thirstyPlants, setThirstyPlants] = useState<number[]>([]);
  const [careReminders, setCareReminders] = useState<any[]>([]);
  const [wateringStatus, setWateringStatus] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const notifiedIds = useRef<Set<string>>(new Set());
  
  // Add Plant Modal state
  const [isAddPlantModalOpen, setIsAddPlantModalOpen] = useState(false);
  const [newPlant, setNewPlant] = useState<{
    name: string, species: string, image_url: string,
    native_region: string, light_requirement: string, water_requirement: string,
    humidity: string, pet_friendly: boolean,
    water_freq: number, light_req: string, care_plan: any, purchased_on: string, placement: string, room: string
  }>({
    name: '', species: '', image_url: '',
    native_region: '', light_requirement: '', water_requirement: '',
    humidity: '', pet_friendly: false,
    water_freq: 7, light_req: 'Not sure', care_plan: null, purchased_on: '', placement: '', room: ''
  });
  const [isAdding, setIsAdding] = useState(false);
  const [setupDraft, setSetupDraft] = useState<SetupPlant | null>(null);
  const [setupError, setSetupError] = useState('');
  const [welcomePlant, setWelcomePlant] = useState<{ id: number; name: string } | null>(null);
  useWeather();
  
  // Camera state
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // AI & Identification State
  const [isIdentifying, setIsIdentifying] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [plantInfo, setPlantInfo] = useState<{ species: string, description: string } | null>(null);
  const [cameraMode, setCameraMode] = useState<'capture' | 'identify' | 'diagnose'>('capture');
  const [healthStatus, setHealthStatus] = useState<{ diagnosis: string, treatment: string, health_status: string, identification?: { species: string, photo_match: number }, placement?: string } | null>(null);
  const [isDiagnosingModalOpen, setIsDiagnosingModalOpen] = useState(false);
  const [isIdentificationOpen, setIsIdentificationOpen] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [carePlantId, setCarePlantId] = useState<number | null>(null);
  const [careFeedback, setCareFeedback] = useState('');
  const carePlant = plants.find(plant => Number(plant.id) === carePlantId) || plants[0] || null;
  

  // Gamification State
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }
    
    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);

    fetchPlants(parsedUser.id);
    const checkWateringNeeds = async () => {
      try {
        const res = await authFetch(`get_notifications.php?user_id=${parsedUser.id}`);
        const data = await res.json();
        if (data.status === 'success') {
          const tPlants = Array.isArray(data.notifications) ? data.notifications : [];
          const routineReminders = Array.isArray(data.care_reminders) ? data.care_reminders : [];
          setThirstyPlants(tPlants.map((p: any) => Number(p.id)));
          setCareReminders(routineReminders);
          setWateringStatus('ready');
          
          tPlants.forEach((plant: any) => {
            const key = `soil:${plant.id}`;
            if (!notifiedIds.current.has(key)) {
              if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(`Check ${plant.name}'s soil 💧`, {
                  body: `Check the soil moisture before deciding whether ${plant.name} needs water.`,
                });
              }
              notifiedIds.current.add(key);
            }
          });
          routineReminders.forEach((reminder: any) => {
            const key = `${reminder.type}:${reminder.plant_id}:${new Date().toDateString()}`;
            if (reminder.notification_mode === 'browser' && !notifiedIds.current.has(key) && 'Notification' in window && Notification.permission === 'granted') {
              new Notification(`${reminder.title}: ${reminder.name}`, { body: reminder.message });
            }
            notifiedIds.current.add(key);
          });
        } else {
          setWateringStatus('unavailable');
        }
      } catch (e) {
        setWateringStatus('unavailable');
        console.error("Failed to check notifications", e);
      }
    };

    checkWateringNeeds();
    const interval = setInterval(checkWateringNeeds, 30000);
    return () => clearInterval(interval);
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const refresh = () => fetchPlants(user.id);
    window.addEventListener('pnapana:plants-changed', refresh);
    return () => window.removeEventListener('pnapana:plants-changed', refresh);
  }, [user]);

  useEffect(() => {
    const syncNavigation = () => {
      const add = new URLSearchParams(window.location.search).get('add');
      if (add) {
        setNewPlant(current => ({ ...current, name: add, species: add }));
        setIsAddPlantModalOpen(true);
        window.history.replaceState(null, '', '/dashboard');
      }
      if (new URLSearchParams(window.location.search).get('action') === 'scan') {
        setIsIdentificationOpen(true);
        window.history.replaceState(null, '', '/dashboard');
      }
    };
    syncNavigation();
    window.addEventListener('pnapana:scan', syncNavigation);
    return () => window.removeEventListener('pnapana:scan', syncNavigation);
  }, []);

  useEffect(() => {
    if (!user || !window.location.hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [user, carePlant?.id]);

  function fetchPlants(userId: number) {
    const request = ++plantsRequest.current;
    setPlantsError(false);
    authFetch(`get_plants.php?user_id=${userId}`)
      .then(res => res.json())
      .then(data => {
        if (data.status !== 'success' || !Array.isArray(data.plants)) throw new Error('Garden unavailable');
        if (request === plantsRequest.current) setPlants(data.plants);
      })
      .catch(() => { if (request === plantsRequest.current) setPlantsError(true); })
      .finally(() => { if (request === plantsRequest.current) setPlantsLoading(false); });
  }

  const handleAddPlant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newPlant.name || !newPlant.species || !newPlant.placement || !newPlant.room) return;
    setSetupError('');
    setSetupDraft({ ...newPlant });
    setIsAddPlantModalOpen(false);
    stopCamera();
  };

  const completeNewPlantSetup = async ({ name, setup }: { name: string; setup: PlantSetupValues }) => {
    if (!user) return;
    setIsAdding(true);
    setSetupError('');
    try {
      const res = await authFetch('add_plant.php', {
        method: 'POST',
        body: JSON.stringify({ ...newPlant, name, setup, user_id: user.id, weather_location: getWeatherSnapshot().selectedLocation })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setSetupDraft(null);
        setNewPlant({
          name: '', species: '', image_url: '',
          native_region: '', light_requirement: '', water_requirement: '',
          humidity: '', pet_friendly: false,
          water_freq: 7, light_req: 'Not sure', care_plan: null, purchased_on: '', placement: '', room: ''
        });
        setCarePlantId(Number(data.plant_id));
        setWelcomePlant({ id: Number(data.plant_id), name });
        fetchPlants(user.id);
        window.dispatchEvent(new Event('pnapana:plant-setup-refresh'));
        router.push(`/plant?id=${encodeURIComponent(String(data.plant_id))}&added=1`);
      } else {
        if (data.code === 'PLAN_LIMIT_REACHED') {
          if (confirm(`${data.message}\n\nWould you like to upgrade your plan now?`)) {
            setSetupDraft(null);
            router.push('/subscription');
            return;
          }
        } else {
          setSetupError(data.message || 'Could not add this plant. Please try again.');
        }
      }
    } catch (err) {
      console.error(err);
      setSetupError('Could not add this plant. Please try again.');
    } finally {
      setIsAdding(false);
    }
  };

  const startCamera = async (mode: 'capture' | 'identify' | 'diagnose' = 'capture') => {
    setCameraMode(mode);
    setAiError(null);
    if (mode === 'diagnose') setIsDiagnosingModalOpen(true);
    
    setIsCapturing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera", err);
      alert(t('dashboard.couldNotAccessCamera'));
      setIsCapturing(false);
      setIsDiagnosingModalOpen(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setIsCapturing(false);
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0);
      const imageUrl = canvas.toDataURL('image/jpeg');
      
      if (cameraMode === 'identify') {
        identifyPlantFromImage(imageUrl);
      } else if (cameraMode === 'diagnose') {
        diagnosePlant(imageUrl);
      } else {
        validateImageIsPlant(imageUrl);
      }
      stopCamera();
    }
  };

  const validateImageIsPlant = async (imageUrl: string) => {
    setIsIdentifying(true);
    setAiError(null);
    try {
      const res = await authFetch('identify_plant.php', {
        method: 'POST',
        body: JSON.stringify({ image_base64: imageUrl })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setNewPlant(prev => ({ ...prev, image_url: imageUrl }));
      } else {
        setAiError(data.message || t('dashboard.aiCouldNotDetect'));
      }
    } catch (err) {
      console.error(err);
      setAiError(t('dashboard.aiCouldNotDetect'));
    } finally {
      setIsIdentifying(false);
    }
  };

  const identifyPlantFromImage = async (imageUrl: string) => {
    setIsIdentifying(true);
    setPlantInfo(null);
    setAiError(null);
    try {
      const res = await authFetch('identify_plant.php', {
        method: 'POST',
        body: JSON.stringify({ image_base64: imageUrl })
      });
      const data = await res.json();
      if (data.status === 'success') {
        const { identification: id, care_plan: cp } = data;
        setNewPlant(prev => ({
          ...prev,
          name: prev.name || id.common_name || id.species || '',
          species: id.species,
          image_url: imageUrl,
          native_region: cp.native_region || '',
          light_requirement: cp.light?.detail || '',
          water_requirement: cp.water?.instructions || '',
          humidity: cp.humidity?.level || '',
          pet_friendly: !!cp.toxicity?.pet_friendly,
          water_freq: cp.water?.frequency_days || 7,
          light_req: cp.light?.level || 'Medium',
          care_plan: cp
        }));
        setPlantInfo({ species: id.species, description: id.description });
      } else {
        setAiError(data.message || t('dashboard.noPlantDetected'));
        setNewPlant(prev => ({ ...prev, image_url: '' }));
      }
    } catch (err) {
      console.error(err);
      setAiError(t('dashboard.aiIdentifyFailed'));
      setNewPlant(prev => ({ ...prev, image_url: '' }));
    } finally {
      setIsIdentifying(false);
    }
  };

  const diagnosePlant = async (imageUrl: string) => {
    setIsIdentifying(true);
    setHealthStatus(null);
    setAiError(null);
    try {
      const res = await authFetch('diagnose_plant.php', {
        method: 'POST',
        body: JSON.stringify({ image_base64: imageUrl })
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || t('dashboard.aiIdentifyFailed'));
      }
      setHealthStatus({ diagnosis: data.diagnosis, treatment: data.treatment, health_status: data.health_status, identification: data.identification, placement: data.placement });
    } catch (err) {
      console.error(err);
      setAiError(err instanceof Error ? err.message : t('dashboard.aiIdentifyFailed'));
    } finally {
      setIsIdentifying(false);
    }
  };

  const closeModal = () => {
    setIsAddPlantModalOpen(false);
    setIsDiagnosingModalOpen(false);
    setPlantInfo(null);
    setHealthStatus(null);
    setIsIdentifying(false);
    setAiError(null);
    setIsIdentificationOpen(false);
    stopCamera();
  };

  // Keep only one full-screen dialog active at a time. The identification
  // wizard is a required step inside Add Plant, but rendering both overlays
  // together causes one modal to visually cover the other on mobile.
  const openPlantIdentification = () => {
    setIsAddPlantModalOpen(false);
    setIsIdentificationOpen(true);
  };

  const uploadPlantPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) {
      setAiError('Choose a JPG, PNG, or WebP photo smaller than 12 MB.');
      return;
    }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = reject;
        element.src = source;
      });
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
      setNewPlant(previous => ({ ...previous, image_url: canvas.toDataURL('image/jpeg', 0.8) }));
      setAiError(null);
    } catch {
      setAiError('Could not prepare that photo. Try another image.');
    }
  };

  const returnToAddPlant = () => {
    setIsIdentificationOpen(false);
  };

  const applyConfirmedIdentification = async (identified: ConfirmedPlantIdentification) => {
    const draft = { ...newPlant, placement: '', room: '', name: identified.common_name || identified.species, species: identified.species, image_url: identified.primary_image, care_plan: identified.care_plan || null };
    setNewPlant(draft);
    setIsIdentificationOpen(false);
    setSetupDraft(draft);
    setSetupError('');
  };

  const removePlant = (id: number) => {
    authFetch('remove_plant.php', {
      method: 'POST',
      body: JSON.stringify({ id })
    }).then(res => res.json()).then(data => {
      if (data.status === 'success') {
        setPlants(plants.filter(plant => plant.id !== id));
      }
    });
  };

  const handleWaterPlant = async (id: number) => {
    try {
      const res = await authFetch('water_plant.php', {
        method: 'POST',
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.status === 'success') {
        notifiedIds.current.delete(`soil:${id}`);
        setThirstyPlants(prev => prev.filter(pId => pId !== id));
        fetchPlants(user!.id);
        const plant = plants.find(item => Number(item.id) === id);
        setCareFeedback(language === 'hi'
          ? `${plant?.name || 'पौधे'} की देखभाल दर्ज हो गई। अगली बार पानी देने से पहले मिट्टी जाँचें।`
          : `${plant?.name || 'Your plant'}’s watering is recorded. Check the soil again before the next watering.`);
        window.dispatchEvent(new Event('pnapana:rewards'));
      }
    } catch(e) {
      console.error(e);
    }
  };

  const toggleFavorite = async (id: number, favorite: boolean) => {
    setPlants(current => current.map(plant => Number(plant.id) === id ? { ...plant, is_favorite: favorite ? 1 : 0 } : plant));
    try {
      const response = await authFetch('toggle_favorite.php', { method: 'POST', body: JSON.stringify({ id, is_favorite: favorite }) });
      const data = await response.json();
      if (data.status !== 'success') fetchPlants(user!.id);
    } catch { fetchPlants(user!.id); }
  };

  const filteredPlants = useMemo(() => {
    const collection = showFavorites ? plants.filter(p => Number(p.is_favorite) === 1) : plants;
    if (!searchQuery) return collection;
    return collection.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.species.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [plants, searchQuery, showFavorites]);

  const health = useMemo(() => gardenHealth(plants, thirstyPlants, careReminders, wateringStatus), [plants, thirstyPlants, careReminders, wateringStatus]);
  const healthById = useMemo(() => new Map(health.entries.map(entry => [Number(entry.plant.id), entry])), [health]);
  const hi = language === 'hi';
  const copy = (english: string, hindi: string) => hi ? hindi : english;
  const healthLabels: Record<HealthCategory, string> = {
    attention: copy('Needs attention', 'विशेष देखभाल'),
    care: copy('Care due', 'देखभाल बाकी'),
    clear: copy('No alerts', 'कोई अलर्ट नहीं'),
    unknown: copy('Check pending', 'जाँच बाकी'),
  };
  const healthMetrics = [
    { category: 'attention' as const, icon: CircleAlert },
    { category: 'care' as const, icon: Droplets },
    { category: 'clear' as const, icon: CircleCheck },
    { category: 'unknown' as const, icon: Clock3 },
  ];
  const priorityPlant = health.entries.find(entry => entry.category === 'attention' || entry.category === 'care');
  const gardenUnavailable = plantsError && plants.length === 0;
  const careEntries = showAllCare ? health.entries : health.entries.slice(0, 4);
  const careMessage = (entry: typeof health.entries[number]) => {
    if (entry.needsAttention) return entry.reminder?.type === 'disease_followup'
      ? entry.reminder.title || copy('Recovery photo due', 'रिकवरी फ़ोटो बाकी')
      : copy('Review possible health issue', 'संभावित समस्या की जाँच करें');
    if (entry.needsSoil) return copy('Check soil moisture before watering', 'पानी देने से पहले मिट्टी की नमी जाँचें');
    if (entry.reminder) return entry.reminder.title || copy('Care reminder', 'देखभाल का रिमाइंडर');
    if (entry.category === 'clear') return copy('No care alerts right now', 'अभी कोई देखभाल अलर्ट नहीं');
    return wateringStatus === 'checking' ? copy('Checking care status…', 'देखभाल की जानकारी देख रहे हैं…')
      : copy('Care status not confirmed', 'देखभाल की जानकारी की पुष्टि नहीं हुई');
  };

  if (!user) return <Loader fullScreen label={t('common.loading')} />;

  return (
    <div className={styles.container}>
      {setupDraft && (
        <PlantSetupWizard
          plant={setupDraft}
          busy={isAdding}
          serverError={setupError}
          onBack={() => { setSetupDraft(null); setSetupError(''); setIsAddPlantModalOpen(true); }}
          onComplete={completeNewPlantSetup}
        />
      )}

      {isIdentificationOpen && (
        <PlantIdentificationWizard onClose={returnToAddPlant} onConfirmed={applyConfirmedIdentification} />
      )}
      
      {/* Animated Mesh Background for Premium Feel */}
      <div className={styles.meshBg}>
        <div className={styles.meshOrb1}></div>
        <div className={styles.meshOrb2}></div>
        <div className={styles.meshOrb3}></div>
      </div>

      {/* --- ADD PLANT MODAL --- */}
      {isAddPlantModalOpen && (
        <motion.div
          className={styles.modalOverlay}
          onClick={closeModal}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            className={styles.modalContent}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-plant-title"
            onClick={e => e.stopPropagation()}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <button type="button" className={styles.closeBtn} onClick={closeModal} aria-label={language === 'hi' ? 'पौधा जोड़ने का फ़ॉर्म बंद करें' : 'Close add plant form'}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
            <div className={styles.addPlantHeading}>
              <span className={styles.addPlantIcon}><Sprout size={21} /></span>
              <div>
                <h2 id="add-plant-title">{t('dashboard.modalAddTitle')}</h2>
                <p>{language === 'hi' ? 'नाम, जगह और चाहें तो फ़ोटो जोड़ें। देखभाल की जानकारी बाद में बदल सकते हैं।' : 'Add its name, location and an optional photo. You can refine its care later.'}</p>
              </div>
            </div>
            <form onSubmit={handleAddPlant} className={styles.addPlantForm}>
              <div className={styles.addPlantFields}>
                <div className={`${styles.inputGroup} ${styles.addPlantField}`}>
                  <label htmlFor="plant-name">{t('dashboard.plantNameLabel')}</label>
                  <input id="plant-name" type="text" required value={newPlant.name} onChange={e => setNewPlant({...newPlant, name: e.target.value})} placeholder={t('dashboard.plantNamePlaceholder')} />
                </div>
                <div className={`${styles.inputGroup} ${styles.addPlantField}`}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor="plant-species">{t('dashboard.speciesLabel')}</label>
                    <button type="button" onClick={openPlantIdentification} className={styles.identifyBtn}>
                      <ScanLine size={14} /> {language === 'hi' ? 'फ़ोटो से पहचानें' : 'Identify from a photo'}
                    </button>
                  </div>
                  <input id="plant-species" type="text" required value={newPlant.species} onChange={e => setNewPlant({...newPlant, species: e.target.value})} placeholder={t('dashboard.speciesPlaceholder')} />
                </div>
                <div className={`${styles.inputGroup} ${styles.addPlantField}`}>
                  <label htmlFor="plant-placement">{language === 'hi' ? 'यह कहाँ रखा है?' : 'Where does it grow?'}</label>
                  <select id="plant-placement" required value={newPlant.placement} onChange={e => setNewPlant({...newPlant, placement: e.target.value, room: e.target.value === 'outdoor' ? 'Balcony' : 'Living room' })}>
                    <option value="">{language === 'hi' ? 'जगह चुनें' : 'Choose a location'}</option><option value="indoor">{language === 'hi' ? 'घर के अंदर' : 'Indoor'}</option><option value="outdoor">{language === 'hi' ? 'बाहर' : 'Outdoor'}</option>
                  </select>
                </div>
                <div className={`${styles.inputGroup} ${styles.addPlantField}`}>
                  <label htmlFor="plant-room">{language === 'hi' ? 'कमरा या क्षेत्र' : 'Room or area'}</label>
                  <select id="plant-room" required value={newPlant.room} onChange={e => setNewPlant({...newPlant, room: e.target.value})}>
                    <option value="">{language === 'hi' ? 'क्षेत्र चुनें' : 'Choose an area'}</option>{['Living room','Bedroom','Kitchen','Bathroom','Office','Balcony','Terrace','Garden'].map((area, index) => <option key={area} value={area}>{language === 'hi' ? ['बैठक','शयनकक्ष','रसोई','बाथरूम','दफ़्तर','बालकनी','छत','बगीचा'][index] : area}</option>)}
                  </select>
                </div>
              </div>

              {isIdentifying && (
                <div className={styles.identifyingState} style={{marginBottom: '1rem'}}>
                  <Loader />
                  <p>{cameraMode === 'identify' ? t('dashboard.analyzingFeatures') : t('dashboard.validatingImage')}</p>
                </div>
              )}

              {aiError && (
                <div className={styles.aiErrorCard} style={{background: 'rgba(231, 76, 60, 0.1)', color: '#c0392b', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(231, 76, 60, 0.3)', marginBottom: '1rem', fontWeight: 500}}>
                  ⚠️ {aiError}
                </div>
              )}

              {plantInfo && !isIdentifying && cameraMode === 'identify' && !aiError && (
                <div className={styles.plantInfoCard}>
                  <h4>{t('dashboard.aboutThisPlant')}</h4>
                  <p>{plantInfo.description}</p>
                </div>
              )}

              <div className={`${styles.inputGroup} ${styles.photoField}`}>
                <div className={styles.photoFieldHeading}>
                  <span className={styles.photoFieldIcon}><ScanLine size={17} /></span>
                  <div><label htmlFor="plant-photo-upload">{t('dashboard.plantPhotoLabel')}</label><small>{language === 'hi' ? 'अभी फ़ोटो जोड़ें या बाद में जोड़ें।' : 'Add a photo now or come back to it later.'}</small></div>
                </div>
                {isCapturing && cameraMode !== 'diagnose' ? (
                  <div>
                    <video ref={videoRef} autoPlay playsInline className={styles.cameraView} />
                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                    <div className={styles.cameraActions}>
                      <button type="button" onClick={captureImage} className={styles.snapBtn}>{t('dashboard.snapPhoto')}</button>
                      <button type="button" onClick={stopCamera} className={styles.cancelCamBtn}>{t('dashboard.cancel')}</button>
                    </div>
                  </div>
                ) : (
                  <div>
                    {newPlant.image_url ? (
                      <div>
                        <img src={newPlant.image_url} alt="Preview" className={styles.imagePreview} />
                        <button type="button" onClick={() => setNewPlant({...newPlant, image_url: ''})} className={styles.cameraBtn}>{t('dashboard.removePhoto')}</button>
                      </div>
                    ) : (
                      <div>
                        <input id="plant-photo-upload" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => uploadPlantPhoto(event.target.files?.[0])} />
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className={styles.addPlantActions}>
                <span>{language === 'hi' ? 'शुरू करने के लिए नाम, पौधे का प्रकार और जगह काफ़ी है।' : 'Name, plant type, and location are enough to start.'}</span>
                <button type="submit" className={styles.submitBtn} disabled={isAdding || isCapturing}>
                  <><Sprout size={17} /> {language === 'hi' ? 'देखें और पौधा जोड़ें' : 'Review and add plant'}</>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}

      {/* --- AI DOCTOR MODAL --- */}
      {isDiagnosingModalOpen && (
        <motion.div
          className={styles.modalOverlay}
          onClick={closeModal}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            className={styles.modalContent}
            onClick={e => e.stopPropagation()}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <button type="button" className={styles.closeBtn} onClick={closeModal}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
            <h2>{t('dashboard.aiDoctorTitle')}</h2>

            {!healthStatus && !isIdentifying && isCapturing && (
              <>
                <p style={{marginBottom: '1rem', color: 'var(--text-secondary)'}}>{t('dashboard.aiDoctorSnapPrompt')}</p>
                <div style={{position: 'relative', overflow: 'hidden', borderRadius: '16px'}}>
                  <video ref={videoRef} autoPlay playsInline className={styles.cameraView} style={{margin: 0}} />
                  <div className={styles.focusFrame}>
                    <div className={styles.focusCornerTL}></div><div className={styles.focusCornerTR}></div>
                    <div className={styles.focusCornerBL}></div><div className={styles.focusCornerBR}></div>
                  </div>
                </div>
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                <div className={styles.cameraActions}>
                  <button type="button" onClick={captureImage} className={styles.snapBtn}>{t('dashboard.analyzeHealth')}</button>
                </div>
              </>
            )}

            {isIdentifying && cameraMode === 'diagnose' && (
              <div className={styles.identifyingState} style={{marginTop: '2rem'}}>
                <div className={styles.scanLine}></div>
                <Loader />
                <p>{t('dashboard.diagnosing')}</p>
              </div>
            )}

            {aiError && cameraMode === 'diagnose' && (
              <p role="alert" style={{ marginTop: '1rem', color: 'var(--error, #b42318)' }}>{aiError}</p>
            )}

            {healthStatus && (
              <div className={styles.diagnosisCard}>
                <p>{language === 'hi' ? '1. पौधे की स्थिति' : '1. Plant condition'}</p>
                <div className={styles.diagHeader}>
                  <span className={styles.diagIcon}>{healthStatus.health_status === 'healthy' ? '🌿' : '⚠️'}</span>
                  <h3>{healthStatus.health_status === 'healthy' ? (language === 'hi' ? 'फ़ोटो में कोई साफ समस्या नहीं दिखी' : 'No clear issue seen in this photo') : (language === 'hi' ? 'संभावित समस्या' : 'Possible issue')}: {healthStatus.diagnosis}</h3>
                </div>
                <div className={styles.diagBody}>
                  <h4>{t('dashboard.treatmentPlan')}</h4>
                  <p>{healthStatus.treatment}</p>
                  <h4>{language === 'hi' ? '2. पौधे की पहचान' : '2. Plant identification'}</h4>
                  <p>{healthStatus.identification?.species ? `${healthStatus.identification.species} (${Math.round(healthStatus.identification.photo_match * 100)}% photo match). ${language === 'hi' ? 'पत्तों से मिलाकर जाँचें।' : 'Compare its leaves before relying on this match.'}` : (language === 'hi' ? 'इस फ़ोटो से पहचान की पुष्टि नहीं हुई।' : 'Identification could not be confirmed from this photo.')}</p>
                  <h4>{language === 'hi' ? '3. इसे कहाँ रखें' : '3. Where to put it'}</h4>
                  <p>{healthStatus.placement}</p>
                </div>
                <button className={styles.submitBtn} onClick={closeModal} style={{marginTop: '1.5rem'}}>{t('dashboard.gotItThanks')}</button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      <DayLine name={user.name.split(' ')[0]} />
      <CareHero
        title={!plants.length ? (hi ? <>आज आपके पौधे को <em>क्या चाहिए?</em></> : <>What does your plant <em>need today?</em></>)
          : priorityPlant ? <>{copy('Check on', 'आज देखें')} <em>{priorityPlant.plant.name}</em></>
          : <>{copy('All caught up', 'आज का काम')} <em>{copy('for today.', 'पूरा हुआ।')}</em></>}
        line={!plants.length ? copy('Add a plant you already own. Get care tips for its spot, soil and local weather.', 'अपने घर का पौधा जोड़ें। उसकी जगह, मिट्टी और मौसम के हिसाब से देखभाल जानें।')
          : priorityPlant ? careMessage(priorityPlant) : copy('Take a quiet moment with your plants.', 'अपने पौधों के साथ थोड़ा समय बिताएँ।')}>
        {priorityPlant
          ? <Link href="/my-plants" className={daily.primary}><Droplets size={19} />{copy('Check soil', 'मिट्टी देखें')}</Link>
          : <button type="button" className={daily.primary} onClick={() => setIsIdentificationOpen(true)}><ScanLine size={19} />{copy('Add a plant', 'पौधा जोड़ें')}</button>}
        <Link href="/plant-doctor" className={daily.link}>{copy('Plant help', 'पौधे की मदद')}</Link>
      </CareHero>
      {!plantsLoading && !plants.length && <PopularPlants signedIn />}
      <MomentsRow />

      <details className={daily.more} open={showMore || Boolean(plantsError)} onToggle={e => setShowMore(e.currentTarget.open)}>
        <summary>{copy('More about your garden', 'आपके बगीचे के बारे में और')}<ChevronDown size={18} aria-hidden="true" /></summary>
      <div className={styles.dashGrid}>
        <div className={styles.dashMain}>
        <div className={styles.slotToday}>
      <section id="today-care" className={styles.todaySection}>
        <div className={styles.sectionHeader}><div><h2>{copy('Today’s care', 'आज की देखभाल')}</h2><p>{copy('Health alerts and care reminders, in priority order.', 'सेहत के अलर्ट और देखभाल के रिमाइंडर, प्राथमिकता के अनुसार।')}</p></div><Link href="/care">{copy('View schedule', 'शेड्यूल देखें')} <ArrowUpRight size={15} /></Link></div>
        {careFeedback && <p className={styles.careFeedback} role="status">{careFeedback}</p>}
        {welcomePlant && <div className={styles.welcomeTask} role="status"><Sprout size={24} /><div><strong>{hi ? `${welcomePlant.name} आपके बगीचे में है` : `${welcomePlant.name} is in your garden`}</strong><p>{copy('Meet your plant, review its care plan, and check its soil today.', 'इसका देखभाल प्लान देखें और आज इसकी मिट्टी जाँचें।')}</p></div><Link href={`/plant?id=${welcomePlant.id}`}>{copy('Meet your plant', 'पौधा देखें')} <ArrowUpRight size={15} /></Link></div>}
        {plantsLoading ? <div className={styles.todayEmpty} role="status"><Clock3 size={22} />{copy('Loading your care list…', 'देखभाल की सूची लोड हो रही है…')}</div>
          : gardenUnavailable ? <div className={styles.todayEmpty} role="alert"><CircleAlert size={22} />{copy('Could not load plants.', 'पौधे लोड नहीं हुए।')} <button onClick={() => { setPlantsLoading(true); fetchPlants(user.id); }}>{copy('Retry', 'फिर कोशिश करें')}</button></div>
          : plants.length === 0 ? <div className={styles.todayEmpty}><Sprout size={26} /><p>{copy('Scan your first plant.', 'अपना पहला पौधा स्कैन करें।')}</p><button onClick={() => setIsIdentificationOpen(true)}>{copy('Scan a plant', 'पौधा स्कैन करें')}</button></div>
          : <div className={styles.careList}>
            {careEntries.map(entry => {
              const { plant, category, needsAttention, needsSoil } = entry;
              const Icon = healthMetrics.find(metric => metric.category === category)!.icon;
              return <div key={plant.id} className={styles.todayPlant}>
                <Link href={`/plant?id=${plant.id}`} className={styles.todayPlantInfo}>
                  {plant.image_url ? <img src={plant.image_url} alt="" loading="lazy" /> : <span className={styles.plantPlaceholder}><Sprout size={25} /></span>}
                  <div><strong>{plant.name}</strong><span className={styles.careStatusBadge} data-health={category}><Icon size={14} />{careMessage(entry)}</span>
                  {needsAttention && needsSoil && <span className={styles.todayCareSecondary}>{copy('Also check soil moisture', 'मिट्टी की नमी भी जाँचें')}</span>}
                  {entry.reminder?.message && <span className={styles.todayCareSecondary}>{entry.reminder.message}</span>}</div>
                </Link>
                {needsSoil && !needsAttention ? <button type="button" className={styles.scanPill} onClick={() => handleWaterPlant(Number(plant.id))}>{copy('I watered it', 'पानी दिया')}</button> : <Link href={`/plant?id=${plant.id}${needsAttention ? '&tab=scan' : ''}`} className={styles.scanPill}>{needsAttention ? copy('Check health', 'सेहत जाँचें') : copy('View care', 'देखें')} <ArrowRight size={14} /></Link>}
              </div>;
            })}
            {health.entries.length > 4 && <button type="button" className={styles.moreCare} aria-expanded={showAllCare} onClick={() => setShowAllCare(value => !value)}>{showAllCare ? copy('Show less', 'कम दिखाएँ') : copy(`Show all ${health.total} plants`, `सभी ${health.total} पौधे देखें`)} <ChevronDown size={16} className={showAllCare ? styles.rotateIcon : undefined}/></button>}
          </div>}
      </section>
        </div>
        <div className={styles.slotCollection}>
      {/* --- PLANT COLLECTION --- */}
      <section id="garden" className={styles.collectionSection}>
        <span id="collection" aria-hidden="true" />
        <div className={styles.sectionHeader}>
          <div><h2>{copy('My garden', 'मेरा बगीचा')}</h2><p>{copy('Your plants and their latest care status.', 'आपके पौधे और उनकी देखभाल की स्थिति।')}</p></div><button className={styles.addGardenBtn} onClick={() => setIsIdentificationOpen(true)}>+ {language === 'hi' ? 'पौधा स्कैन करें' : 'Scan a plant'}</button>
        </div>

        {plants.length > 0 && (
          <div className={styles.collectionTools}>
          <div className={styles.collectionFilters} role="group" aria-label="Filter plant collection">
            <button type="button" className={!showFavorites ? styles.collectionFilterActive : ''} onClick={() => setShowFavorites(false)}>All plants <span>{plants.length}</span></button>
            <button type="button" className={showFavorites ? styles.collectionFilterActive : ''} onClick={() => setShowFavorites(true)}><Heart size={15} /> Favorites <span>{plants.filter(p => Number(p.is_favorite) === 1).length}</span></button>
          </div>
          <div className={styles.searchBar}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input
              type="text"
              placeholder={t('dashboard.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          </div>
        )}

        {plantsLoading || gardenUnavailable ? <div className={styles.todayEmpty} role="status">{plantsLoading ? copy('Loading your garden…', 'बगीचा लोड हो रहा है…') : copy('Garden data unavailable.', 'बगीचे की जानकारी उपलब्ध नहीं।')}</div> : plants.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyStateIconWrapper}>
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"></path><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
            </div>
            <p>{t('dashboard.emptyStateText')}</p>
            <button className={styles.emptyStateBtn} onClick={() => setIsIdentificationOpen(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              {language === 'hi' ? 'पहला पौधा स्कैन करें' : 'Scan your first plant'}
            </button>
          </div>
        ) : filteredPlants.length === 0 ? (
          <div className={styles.emptySearch}>{showFavorites && !searchQuery ? 'No favorites yet. Tap the heart on a plant to save it here.' : t('dashboard.noPlantsFound', { query: searchQuery })}</div>
        ) : (
          <motion.div 
            className={styles.plantListGrid}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ staggerChildren: 0.1 }}
          >
              {filteredPlants.map(plant => {
                const entry = healthById.get(Number(plant.id))!;
                const Icon = healthMetrics.find(metric => metric.category === entry.category)!.icon;
                return (
                  <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} key={plant.id} className={styles.plantCardWrapper}>
                    <button type="button" className={`${styles.favoriteBtn} ${Number(plant.is_favorite) === 1 ? styles.favoriteActive : ''}`} onClick={() => toggleFavorite(Number(plant.id), Number(plant.is_favorite) !== 1)} aria-label={Number(plant.is_favorite) === 1 ? `Remove ${plant.name} from favorites` : `Add ${plant.name} to favorites`} title="Favorite plant"><Heart size={17} fill={Number(plant.is_favorite) === 1 ? 'currentColor' : 'none'} /></button>
                    <button type="button" className={styles.removeBtn} onClick={() => removePlant(plant.id)} title={t('dashboard.removePlant')} aria-label={`Remove ${plant.name}`}><Trash2 size={15} /></button>
                    <Link href={`/plant?id=${plant.id}`} className={styles.plantCard}>
                      <div className={styles.plantImageWrapper}>
                        {plant.image_url ? <img src={plant.image_url} alt={plant.name} className={styles.plantImage} loading="lazy" /> : <span className={styles.cardPhotoPlaceholder}><Sprout size={39} strokeWidth={1.3} /></span>}
                        <span className={styles.cardHealthBadge} data-health={entry.category}><Icon size={13} />{healthLabels[entry.category]}</span>
                      </div>
                      <div className={styles.plantInfo}>
                        <div className={styles.plantName}>{plant.name}</div>
                        <div className={styles.plantSpecies}>{plant.species}</div>
                        {plant.purchased_on && <div className={styles.plantAge}>Age · {formatPlantAge(plant.purchased_on)}</div>}
                      </div>
                    </Link>
                    <div className={styles.cardActions}>
                      <Link href={`/plant?id=${plant.id}${entry.needsAttention ? '&tab=scan' : ''}`}>{entry.needsAttention ? <HeartPulse size={16} /> : <ArrowUpRight size={16} />}{entry.needsAttention ? copy('Health', 'सेहत') : copy('View care', 'देखभाल')}</Link>
                      <button type="button" onClick={() => handleWaterPlant(Number(plant.id))} title={copy('Record watering after checking the soil', 'मिट्टी की जाँच के बाद पानी देना दर्ज करें')} aria-label={`Record watering for ${plant.name}`}><Droplets size={17}/></button>
                      <Link href={`/plant?id=${plant.id}&tab=care`} title={t('dashboard.prune')} aria-label={`Care plan for ${plant.name}`}><Sprout size={17}/></Link>
                    </div>
                  </motion.div>
                );
              })}
          </motion.div>
        )}
      </section>
        </div>
        {carePlant && (
        <section id="weather-care" className={styles.plantCareForecast} aria-labelledby="plant-care-forecast-title">
          <div className={styles.plantCareHeader}>
            <div>
              <h2 id="plant-care-forecast-title">Adjusted for today’s weather</h2>
              <p>Weather, watering, light, and growth guidance for your plant.</p>
            </div>
            <label className={styles.plantCarePicker}>
              <span>Plant</span>
              <select
                value={carePlant.id}
                onChange={event => setCarePlantId(Number(event.target.value))}
                aria-label="Choose a plant for today's care guidance"
              >
                {plants.map(plant => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
              </select>
            </label>
          </div>

          <WeatherCard plant={carePlant} />

          <div className={styles.dashboardCarePlan}>
            <div className={styles.dashboardCarePlanHeader}>
              <h2>Care plan</h2>
              <Link href={`/plant?id=${carePlant.id}`}>Full plant details <ArrowUpRight size={15} /></Link>
            </div>
            <div className={styles.dashboardCareRows}>
              <div className={styles.dashboardCareRow}>
                <span className={styles.dashboardCareIcon}><Globe size={22} /></span>
                <div><span className={styles.dashboardCareLabel}>Native to</span><p>{carePlant.native_region || 'Native region not available'}</p></div>
              </div>
              <div className={styles.dashboardCareRow}>
                <span className={styles.dashboardCareIcon}><Sun size={22} /></span>
                <div><span className={styles.dashboardCareLabel}>Light <em>{carePlant.light_req || 'Medium'}</em></span><p>{carePlant.light_requirement || 'Check the detailed care plan for light requirements.'}</p></div>
              </div>
              <div className={styles.dashboardCareRow}>
                <span className={styles.dashboardCareIcon}><Droplets size={22} /></span>
                <div><span className={styles.dashboardCareLabel}>Water <em>Check soil about every {carePlant.water_freq || 7} days</em></span><p>{carePlant.water_requirement || 'Check the topsoil before watering.'}</p></div>
              </div>
            </div>
          </div>
        </section>
      )}
        </div>
        <aside className={styles.dashSide}>
        <div className={styles.slotNext}>
        <section className={styles.nextCare}>
          <div className={styles.nextCareTop}><span className={styles.nextCareIcon}>{priorityPlant?.needsAttention ? <HeartPulse size={22} /> : priorityPlant?.needsSoil ? <Droplets size={22} /> : <Leaf size={22} />}</span><h2>{copy('Your next step', 'अगला कदम')}</h2></div>
          {priorityPlant && !plantsLoading ? <>
            <Link href={`/plant?id=${priorityPlant.plant.id}`} className={styles.priorityPlant}>
              {priorityPlant.plant.image_url ? <img src={priorityPlant.plant.image_url} alt="" /> : <span className={styles.plantPlaceholder}><Sprout size={26} /></span>}
              <div><span className={styles.priorityLabel} data-health={priorityPlant.category}>{healthLabels[priorityPlant.category]}</span><strong>{priorityPlant.plant.name}</strong><p>{careMessage(priorityPlant)}</p></div>
            </Link>
            <Link className={styles.nextCareAction} href={`/plant?id=${priorityPlant.plant.id}${priorityPlant.needsAttention ? '&tab=scan' : ''}`}>{priorityPlant.needsAttention ? copy('Check plant health', 'पौधे की सेहत जाँचें') : copy('View plant care', 'देखभाल देखें')} <ArrowRight size={17} /></Link>
          </> : <>
            <h3>{plantsLoading ? copy('Loading care reminders', 'रिमाइंडर लोड हो रहे हैं') : gardenUnavailable ? copy('Check again shortly', 'कुछ देर बाद जाँचें') : !plants.length ? copy('Meet your first plant', 'अपने पहले पौधे से मिलें') : health.counts.unknown > 0 ? copy('Give your plants a check', 'पौधों की जाँच करें') : copy('Keep an eye on new growth', 'नई वृद्धि पर नज़र रखें')}</h3>
            <p>{plantsLoading ? copy('Your personal care plan is on its way.', 'आपकी देखभाल की जानकारी आ रही है।') : !plants.length && !gardenUnavailable ? copy('Identify a plant and start its personal care plan.', 'पौधे की पहचान करें और देखभाल प्लान शुरू करें।') : copy('Inspect leaves and soil regularly. A photo check can help spot visible problems.', 'पत्तियों और मिट्टी की जाँच करें। फ़ोटो से संभावित समस्या देख सकते हैं।')}</p>
            {!plantsLoading && !gardenUnavailable && !plants.length ? <button className={styles.nextCareAction} onClick={() => setIsIdentificationOpen(true)}>{copy('Scan a plant', 'पौधा स्कैन करें')} <ArrowRight size={17} /></button> : <Link className={styles.nextCareAction} href="/plant-doctor">{copy('Check plant health', 'पौधे की सेहत जाँचें')} <ArrowRight size={17} /></Link>}
          </>}
          {(priorityPlant || (!plantsLoading && !gardenUnavailable && !plants.length)) && <Link href="/plant-doctor" className={styles.doctorLink}><HeartPulse size={16} /> {copy('Open Plant Doctor', 'प्लांट डॉक्टर खोलें')} <ArrowUpRight size={14} /></Link>}
        </section>
        </div>
        <div className={styles.slotHealth}>
        <section className={styles.healthHero} aria-labelledby="garden-health-title" aria-busy={plantsLoading}>
          <div className={styles.healthContent}>
            <div className={styles.healthTitle}><HeartPulse size={20} /><h2 id="garden-health-title">{copy('Garden health', 'बगीचे की सेहत')}</h2></div>
            <div className={styles.healthHeadline}>
              {plantsLoading ? copy('Checking your garden…', 'बगीचे की जाँच हो रही है…')
                : gardenUnavailable ? copy('Garden unavailable', 'बगीचा उपलब्ध नहीं')
                : plants.length === 0 ? copy('Let’s grow your garden', 'अपना बगीचा उगाएँ')
                : health.counts.attention > 0 ? copy(`${health.counts.attention} ${health.counts.attention === 1 ? 'plant needs' : 'plants need'} attention`, `${health.counts.attention} पौधों को विशेष देखभाल चाहिए`)
                : health.counts.care > 0 ? copy('Time for a little care', 'थोड़ी देखभाल का समय')
                : health.counts.unknown > 0 ? copy('Care checks pending', 'देखभाल की जाँच बाकी')
                : copy('No alerts in your garden', 'आपके बगीचे में कोई अलर्ट नहीं')}
            </div>
            <div className={styles.healthTotal}>
              {plantsLoading ? copy('Loading saved plant records and care alerts', 'पौधों की जानकारी और अलर्ट लोड हो रहे हैं')
                : gardenUnavailable ? copy('We couldn’t load your saved plant records.', 'पौधों की सेव की गई जानकारी लोड नहीं हुई।')
                : plants.length ? copy(`${health.total} ${health.total === 1 ? 'plant' : 'plants'} in your garden`, `आपके बगीचे में ${health.total} पौधे`)
                : copy('Add a plant to see its health and care reminders.', 'सेहत और देखभाल के रिमाइंडर देखने के लिए पौधा जोड़ें।')}
            </div>
            {(plantsLoading || gardenUnavailable || plants.length > 0) && (
              <>
                <div className={styles.healthTrack} aria-hidden="true">
                  {!plantsLoading && !gardenUnavailable && healthMetrics.map(({ category }) => health.counts[category] > 0 && <span key={category} data-health={category} style={{ flex: health.counts[category] }} />)}
                </div>
                <div className={styles.healthMetrics}>
                  {healthMetrics.map(({ category, icon: Icon }) => <div key={category} className={styles.healthMetric} data-health={category}><span><Icon size={15} aria-hidden="true" />{healthLabels[category]}</span><strong>{plantsLoading || gardenUnavailable ? '—' : health.counts[category]}</strong></div>)}
                </div>
              </>
            )}
            <div className={styles.healthFooter}>
              <span>{plantsError && !gardenUnavailable ? copy('Showing last loaded garden', 'पिछली उपलब्ध जानकारी') : copy('Based on saved status and care reminders.', 'सेव की गई स्थिति और रिमाइंडर पर आधारित।')}</span>
              {plantsError && <button onClick={() => { setPlantsLoading(plants.length === 0); fetchPlants(user.id); }}><RefreshCw size={14} />{copy('Retry', 'फिर कोशिश करें')}</button>}
              {!plantsLoading && !plantsError && <Link href="/dashboard#garden">{copy('My garden', 'मेरा बगीचा')} <ArrowRight size={15} /></Link>}
            </div>
          </div>
        </section>
        </div>
        <div className={styles.slotWeather}>
      <section className={styles.weatherSection}><div className={styles.sectionHeader}><div><h2>{copy('Your local weather', 'स्थानीय मौसम')}</h2><p>{copy('Plan care around today’s conditions.', 'आज के मौसम के अनुसार देखभाल करें।')}</p></div></div><WeatherCard /></section>
        </div>
        <div className={styles.slotTools}>
      <section className={styles.toolSection}><div className={styles.sectionHeader}><h2>{copy('More ways to care', 'देखभाल के अन्य तरीके')}</h2></div><div className={styles.shortcuts} aria-label={language === 'hi' ? 'और विकल्प' : 'More ways to care'}>
        <Link href="/space"><span className={styles.shortcutGreen}><Compass size={25} strokeWidth={1.6} /></span><strong>{language === 'hi' ? 'नर्सरी और बालकनी' : <>Nursery &<br />Balcony</>}</strong></Link>
        <button onClick={() => plants[0] ? router.push(`/plant?id=${plants[0].id}&tab=scan`) : startCamera('diagnose')}><span className={styles.shortcutBlue}><HeartPulse size={25} strokeWidth={1.6} /></span><strong>Plant SOS</strong></button>
        <Link href="/remedies"><span className={styles.shortcutPeach}><FlaskConical size={25} strokeWidth={1.6} /></span><strong>{language === 'hi' ? 'घरेलू उपाय' : 'Remedies'}</strong></Link>
        <Link href="/garden-manager"><span className={styles.shortcutGreen}><Sparkles size={25} strokeWidth={1.6} /></span><strong>Plant Manager</strong></Link>
        <Link href="/journal"><span className={styles.shortcutBlue}><BookOpen size={25} strokeWidth={1.6} /></span><strong>{language === 'hi' ? 'ग्रोथ जर्नल' : 'Growth Journal'}</strong></Link>
        <Link href="/vacation"><span className={styles.shortcutPeach}><Plane size={25} strokeWidth={1.6} /></span><strong>Vacation Mode</strong></Link>
      </div></section>
        </div>
        </aside>
      </div>

      </details>

    </div>
  );
}
function formatPlantAge(date: string) {
  const start = new Date(`${date}T00:00:00`);
  if (!Number.isFinite(start.getTime())) return '';
  const today = new Date();
  let months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth();
  if (today.getDate() < start.getDate()) months--;
  months = Math.max(0, months);
  if (months < 1) return 'under 1 month';
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  return [years ? `${years}y` : '', remainder ? `${remainder}mo` : ''].filter(Boolean).join(' ');
}
