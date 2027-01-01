'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Loader from '@/components/Loader';
import PlantIdentificationWizard, { type ConfirmedPlantIdentification } from '@/components/PlantIdentificationWizard';
import PlantSetupWizard, { type PlantSetupValues, type SetupPlant } from '@/components/PlantSetupWizard';
import { useWeather } from '@/lib/hooks/useWeather';
import { authFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { getWeatherSnapshot } from '@/lib/weatherStore';

const BLANK = { name: '', species: '', image_url: '', native_region: '', light_requirement: '', water_requirement: '', humidity: '', pet_friendly: false, water_freq: 7, light_req: 'Not sure', care_plan: null, purchased_on: '', placement: '', room: '' };

/** Identify a plant from photos, check its spot and add it to the garden. */
export default function Scan() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [userId, setUserId] = useState<number | null>(null);
  const [draft, setDraft] = useState<(Omit<typeof BLANK, 'care_plan'> & Pick<SetupPlant, 'care_plan'>) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useWeather();

  useEffect(() => {
    try { setUserId(JSON.parse(localStorage.getItem('user')!).id); } catch { router.replace('/login'); }
  }, [router]);

  const confirm = (found: ConfirmedPlantIdentification) => {
    setError('');
    setDraft({ ...BLANK, name: found.common_name || found.species, species: found.species, image_url: found.primary_image, care_plan: found.care_plan || null });
  };
  const save = async ({ name, setup }: { name: string; setup: PlantSetupValues }) => {
    setBusy(true);
    setError('');
    const failed = language === 'hi' ? 'पौधा नहीं जुड़ सका। फिर कोशिश करें।' : 'Could not add this plant. Please try again.';
    try {
      const res = await authFetch('add_plant.php', { method: 'POST', body: JSON.stringify({ ...draft, name, setup, user_id: userId, weather_location: getWeatherSnapshot().selectedLocation }) });
      const data = await res.json();
      if (data.status === 'success') {
        window.dispatchEvent(new Event('pnapana:plant-setup-refresh'));
        window.dispatchEvent(new Event('pnapana:plants-changed'));
        router.push(`/plant?id=${encodeURIComponent(String(data.plant_id))}&added=1`);
      } else if (data.code === 'PLAN_LIMIT_REACHED' && window.confirm(`${data.message}\n\n${language === 'hi' ? 'क्या आप प्लान बदलना चाहते हैं?' : 'Would you like to upgrade your plan now?'}`)) router.push('/subscription');
      else setError(data.message || failed);
    } catch { setError(failed); } finally { setBusy(false); }
  };

  if (!userId) return <Loader fullScreen label={t('common.loading')} />;
  return draft
    ? <PlantSetupWizard plant={draft} busy={busy} serverError={error} onBack={() => setDraft(null)} onComplete={save} />
    : <PlantIdentificationWizard onClose={() => router.push('/my-plants')} onConfirmed={confirm} />;
}
