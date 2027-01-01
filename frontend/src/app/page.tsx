'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { CareHero, DayLine, MomentsRow, PopularPlants } from '@/components/daily/Today';
import daily from '@/components/daily/daily.module.css';

export default function HomePage() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const copy = (en: string, hindi: string) => (hi ? hindi : en);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(Boolean(localStorage.getItem('user'))), []);

  return (
    <div className={daily.page}>
      <DayLine />
      <CareHero title={hi ? <>आज आपके पौधे को <em>क्या चाहिए?</em></> : <>What does your plant <em>need today?</em></>}
        line={copy('Add a plant you already own. Get care tips for its spot, soil and local weather.', 'अपने घर का पौधा जोड़ें। उसकी जगह, मिट्टी और मौसम के हिसाब से देखभाल जानें।')}>
        <Link href={signedIn ? '/dashboard?action=scan' : '/login?mode=signup'} className={daily.primary}><Plus size={19} aria-hidden="true" />{copy('Add a plant', 'पौधा जोड़ें')}</Link>
        <Link href="/my-plants?help=1" className={daily.link}>{copy('Plant help', 'पौधे की मदद')}</Link>
      </CareHero>
      <PopularPlants signedIn={signedIn} />
      <MomentsRow />
    </div>
  );
}
