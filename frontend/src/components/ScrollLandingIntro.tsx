'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, MoveUpRight } from 'lucide-react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import PlantScene3D from './PlantScene3D';
import styles from './ScrollLandingIntro.module.css';

type Props = { startHref: string; startLabel: string };

export default function ScrollLandingIntro({ startHref, startLabel }: Props) {
  const { language, setLanguage } = useLanguage();
  const hi = language === 'hi';
  const copy = (en: string, hindi: string) => hi ? hindi : en;
  const reducedMotion = useReducedMotion() ?? false;
  const trackRef = useRef<HTMLElement>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);
  const { scrollYProgress: progress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const { scrollYProgress: galleryProgress } = useScroll({ target: galleryRef, offset: ['start end', 'end start'] });
  useMotionValueEvent(progress, 'change', value => setChapter(value < .31 ? 0 : value < .7 ? 1 : 2));
  const heroOpacity = useTransform(progress, [0, .23, .34], [1, 1, 0]);
  const heroY = useTransform(progress, [0, .34], [0, -90]);
  const statementOpacity = useTransform(progress, [.25, .42, .59, .72], [0, 1, 1, 0]);
  const statementScale = useTransform(progress, [.28, .52], [.86, 1]);
  const finalOpacity = useTransform(progress, [.68, .82, 1], [0, 1, 1]);
  const finalY = useTransform(progress, [.68, .86], [65, 0]);
  const sceneOpacity = useTransform(progress, [0, .23, .38], [0, 0, 1]);
  const imageOneY = useTransform(galleryProgress, [0, 1], [130, -90]);
  const imageTwoY = useTransform(galleryProgress, [0, 1], [220, -130]);
  const imageThreeY = useTransform(galleryProgress, [0, 1], [180, -110]);

  return <>
    <section ref={trackRef} className={styles.experienceTrack} aria-labelledby="landing-title">
      <div className={styles.experienceViewport}>
        <div className={styles.backdrop} aria-hidden="true" />
        <motion.div className={styles.sceneLayer} style={{ opacity: reducedMotion ? (chapter === 0 ? 0 : 1) : sceneOpacity }}><PlantScene3D progress={progress} reducedMotion={reducedMotion} className={styles.canvas} /></motion.div>
        <div className={styles.grain} aria-hidden="true" />
        <div className={styles.topline}><span>PNAPANA <span className={styles.slash}>/</span> 001</span><div className={styles.languageSwitch} role="group" aria-label="Language / भाषा"><button type="button" aria-pressed={!hi} onClick={() => setLanguage('en')} lang="en">EN</button><span>/</span><button type="button" aria-pressed={hi} onClick={() => setLanguage('hi')} lang="hi">हिन्दी</button></div></div>
        <motion.div className={`${styles.chapter} ${styles.heroChapter}`} style={{ opacity: reducedMotion ? (chapter === 0 ? 1 : 0) : heroOpacity, y: reducedMotion ? 0 : heroY }} aria-hidden={chapter !== 0}>
          <span className={styles.eyebrow}>{copy('PLANT CARE, REIMAGINED', 'पौधों की देखभाल, नए अंदाज़ में')}</span>
          <h1 id="landing-title">{hi ? <>बढ़ें<br /><em>अलग अंदाज़ में।</em></> : <>GROW<br /><em>BEYOND</em><br />ORDINARY.</>}</h1>
          <div className={styles.heroDetails}><p>{copy('Meet your plants. Understand their world. Give every leaf a little more life.', 'अपने पौधों को जानें। उनकी दुनिया समझें। हर पत्ती को थोड़ा और जीवन दें।')}</p><Link href={startHref} tabIndex={chapter === 0 ? 0 : -1} className={styles.primaryCta}>{startLabel}<MoveUpRight size={19} aria-hidden="true" /></Link></div>
        </motion.div>
        <motion.div className={`${styles.chapter} ${styles.statementChapter}`} style={{ opacity: reducedMotion ? (chapter === 1 ? 1 : 0) : statementOpacity, scale: reducedMotion ? 1 : statementScale }} aria-hidden={chapter !== 1}>
          <span className={styles.eyebrow}>002 / {copy('A NEW PERSPECTIVE', 'एक नया नज़रिया')}</span>
          <h2>{hi ? <>हर पत्ती<br />की <em>कहानी।</em></> : <>EVERY LEAF<br />HAS A <em>STORY.</em></>}</h2>
          <p>{copy('The right care starts with seeing more than a name.', 'सही देखभाल नाम से आगे की बात समझने से शुरू होती है।')}</p>
        </motion.div>
        <motion.div className={`${styles.chapter} ${styles.finalChapter}`} style={{ opacity: reducedMotion ? (chapter === 2 ? 1 : 0) : finalOpacity, y: reducedMotion ? 0 : finalY }} aria-hidden={chapter !== 2}>
          <span className={styles.eyebrow}>003 / {copy('MADE FOR REAL LIFE', 'असली ज़िंदगी के लिए')}</span>
          <h2>{hi ? <>आपका पौधा।<br /><em>आपकी दुनिया।</em></> : <>YOUR PLANT.<br /><em>YOUR WORLD.</em></>}</h2>
          <p>{copy('A simple routine shaped by your plant, its spot and your local weather.', 'आपके पौधे, उसकी जगह और स्थानीय मौसम के मुताबिक सरल दिनचर्या।')}</p>
          <Link href={startHref} tabIndex={chapter === 2 ? 0 : -1} className={styles.primaryCta}>{startLabel}<MoveUpRight size={19} aria-hidden="true" /></Link>
        </motion.div>
        <div className={styles.bottomline}><a href="#plant-story">{copy('SCROLL TO EXPLORE', 'नीचे देखें')} <ArrowDown size={15} aria-hidden="true" /></a><span>0{chapter + 1} / 03</span></div>
      </div>
    </section>
    <section id="plant-story" ref={galleryRef} className={styles.gallery} aria-labelledby="story-title">
      <div className={styles.galleryIntro}><span className={styles.eyebrow}>004 / {copy('THE DETAILS MATTER', 'छोटी बातें मायने रखती हैं')}</span><h2 id="story-title">{hi ? <>पास से देखें।<br /><em>बेहतर समझें।</em></> : <>LOOK CLOSER.<br /><em>GROW BETTER.</em></>}</h2><p>{copy('See the leaf. Feel the soil. Notice the change. Care begins with attention.', 'पत्ती देखें। मिट्टी महसूस करें। बदलाव पहचानें। देखभाल ध्यान देने से शुरू होती है।')}</p><a href="#how-it-works" className={styles.galleryLink}>{copy('How it works', 'यह कैसे काम करता है')} <ArrowRight size={18} aria-hidden="true" /></a></div>
      <div className={styles.galleryStage}>
        <motion.figure className={`${styles.galleryImage} ${styles.galleryImageOne}`} style={{ y: reducedMotion ? 0 : imageOneY }}><img src="/plants/leaf.webp" width="950" height="620" loading="lazy" alt={copy('Detailed green leaf', 'हरी पत्ती का नज़दीकी दृश्य')} /><figcaption>01 / {copy('OBSERVE', 'देखें')}</figcaption></motion.figure>
        <motion.figure className={`${styles.galleryImage} ${styles.galleryImageTwo}`} style={{ y: reducedMotion ? 0 : imageTwoY }}><img src="/plants/hands.webp" width="1100" height="760" loading="lazy" alt={copy('Hands tending the soil of a plant', 'पौधे की मिट्टी की देखभाल करते हाथ')} /><figcaption>02 / {copy('UNDERSTAND', 'समझें')}</figcaption></motion.figure>
        <motion.figure className={`${styles.galleryImage} ${styles.galleryImageThree}`} style={{ y: reducedMotion ? 0 : imageThreeY }}><img src="/plants/jungle.webp" width="820" height="1020" loading="lazy" alt={copy('Lush plants growing together', 'साथ बढ़ते हरे-भरे पौधे')} /><figcaption>03 / {copy('GROW', 'बढ़ें')}</figcaption></motion.figure>
      </div>
    </section>
  </>;
}
