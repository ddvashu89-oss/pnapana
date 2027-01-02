'use client';
import { useState } from 'react';
import Link from 'next/link';
import { GUIDANCE, KINDS, OTHER, SYMPTOMS, kindPlate } from '@/garden/data';
import { HI } from '@/garden/hi';
import { Icon, type IconName } from '@/garden/icons';
import Vine from '@/garden/Vine';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import styles from './Website.module.css';

const SIGN_UP = '/login?mode=signup';
type Say = (en: string, hindi: string) => string;
type Job = { kind: number; icon: IconName; state: 'due' | 'follow'; title: [string, string]; detail: [string, string]; action: [string, string]; status: [string, string] };
const JOBS: Job[] = [
  { kind: 3, icon: 'Droplet', state: 'due', title: ['Monstera', 'मॉन्स्टेरा'], detail: ['Feel the top 2–3 cm of soil', 'ऊपर की 2–3 सेमी मिट्टी छूकर देखें'], action: ['Check soil', 'मिट्टी जाँचें'], status: ['Care due', 'देखभाल बाकी'] },
  { kind: 0, icon: 'RotateCw', state: 'due', title: ['Tulsi', 'तुलसी'], detail: ['Turn the pot towards the light', 'गमले को रोशनी की ओर घुमाएँ'], action: ['Rotate', 'घुमाएँ'], status: ['Care due', 'देखभाल बाकी'] },
  { kind: 6, icon: 'HeartPulse', state: 'follow', title: ['Peace lily', 'पीस लिली'], detail: ['See if more leaves turned yellow', 'देखें कि और पत्तियाँ पीली हुईं या नहीं'], action: ['Follow up', 'दोबारा देखें'], status: ['Yellow leaves', 'पीली पत्तियाँ'] },
];

/** What visitors see before they create an account. */
export default function Website() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const say: Say = (en, hindi) => (hi ? hindi : en);
  return <div className={styles.site}>
    <section className={styles.hero}><div className={styles.wrap}>
      <h1>{say('Know what each plant needs today', 'जानें, आज किस पौधे को क्या चाहिए')}</h1>
      <p>{say('Add your plants, and Pnapana tells you which pot to check, when to check it and what to look for.', 'अपने पौधे जोड़ें। Pnapana बताएगा कि कौन सा गमला कब जाँचना है और क्या देखना है।')}</p>
      <div className={styles.actions}><Link className={styles.button} href={SIGN_UP}>{say('Create free account', 'मुफ़्त खाता बनाएँ')}</Link><a className={`${styles.button} ${styles.ghost}`} href="#features">{say('See how it works', 'देखें यह कैसे काम करता है')}</a></div>
    </div></section>

    <Morning say={say} />

    <section className={styles.scan}><div className={styles.wrap}><div>
      <h2>{say('Not sure which plant it is?', 'पता नहीं यह कौन सा पौधा है?')}</h2>
      <p>{say('Take three photos: the whole plant, one leaf, and the stem or a flower. Pnapana suggests a name, and you check it before the plant joins your garden.', 'तीन फ़ोटो लें: पूरा पौधा, एक पत्ती, और तना या फूल। Pnapana नाम सुझाता है, और बगीचे में जोड़ने से पहले आप उसे जाँच लेते हैं।')}</p>
      <p>{say('Already know the name? Pick it from the list and skip the photos.', 'नाम पहले से पता है? सूची से चुनें, फ़ोटो की ज़रूरत नहीं।')}</p>
    </div></div></section>

    <Symptoms say={say} hi={hi} />

    <section className={styles.weather}><div className={styles.wrap}>
      <h2>{say('The advice changes with your weather', 'मौसम बदलता है, तो सलाह भी')}</h2>
      <dl>{([
        ['Sun', 'Hot days', 'गर्म दिन', 'Check sunny balcony pots first, then feel the soil indoors.', 'पहले धूप वाली बालकनी के गमले देखें, फिर अंदर की मिट्टी छूकर देखें।'],
        ['Rain', 'Rain', 'बारिश', 'See whether it reached your pots. Indoor plants still need their own soil check.', 'देखें कि बारिश गमलों तक पहुँची या नहीं। अंदर के पौधों की मिट्टी फिर भी जाँचें।'],
        ['Cloud', 'Cold nights', 'ठंडी रातें', 'Keep pots away from cold drafts, and feel the soil before you water.', 'गमलों को ठंडी हवा से दूर रखें और पानी देने से पहले मिट्टी छूकर देखें।'],
      ] as [IconName, string, string, string, string][]).map(([icon, en, hindi, text, textHi]) => <div key={en}><dt><Icon name={icon} size={30} />{say(en, hindi)}</dt><dd>{say(text, textHi)}</dd></div>)}</dl>
      <p>{say('You choose the city. Sharing your location is optional.', 'शहर आप चुनते हैं। लोकेशन साझा करना ज़रूरी नहीं है।')}</p>
    </div></section>

    <section className={`${styles.wrap} ${styles.library}`}>
      <div className={styles.lead}><h2>{say('Made for the plants on Indian balconies', 'भारतीय बालकनियों के पौधों के लिए')}</h2>
        <p>{say(`${OTHER} common plants come with their own light and watering guide, and you can search in English or Hindi. Anything else can be added too.`, `${OTHER} आम पौधों के लिए रोशनी और पानी की अपनी गाइड है। हिन्दी या अंग्रेज़ी में खोजें। बाकी पौधे भी जोड़ सकते हैं।`)}</p></div>
      <ul>{KINDS.slice(0, OTHER).map(k => <li key={k.id}><img src={kindPlate(k.id)} alt="" width="320" height="320" loading="lazy" /><span>{hi ? HI[k.name] ?? k.name : k.name}</span></li>)}</ul>
    </section>

    <section className={`${styles.wrap} ${styles.away}`}>
      <img src="/art/courtyard-window.webp" alt={say('A woman tending potted plants at an arched window', 'खिड़की के पास गमलों की देखभाल करती एक महिला')} width="1200" height="770" loading="lazy" />
      <div><h2>{say('Going away? Leave clear instructions', 'बाहर जा रहे हैं? साफ़ निर्देश छोड़ जाएँ')}</h2>
        <p>{say('Set your travel dates and who is looking after the plants, then share a list of what to check.', 'यात्रा की तारीखें और देखभाल करने वाले का नाम भरें, फिर जाँचने की सूची साझा करें।')}</p>
        <h3>{say('Share the work at home', 'घर में काम बाँटें')}</h3><p>{say('Name the people in your household and assign each plant to someone.', 'घर के लोगों के नाम जोड़ें और हर पौधे की ज़िम्मेदारी किसी को दें।')}</p>
        <h3>{say('Keep a photo journal', 'फ़ोटो डायरी रखें')}</h3><p>{say('Dated photos and notes show whether a plant is really getting better.', 'तारीख वाली फ़ोटो और नोट्स से पता चलता है कि पौधा सच में सुधर रहा है या नहीं।')}</p></div>
    </section>

    <section className={styles.together}><div className={styles.wrap}>
      <div><h2>{say('Ask other plant people', 'दूसरे पौधा-प्रेमियों से पूछें')}</h2><p>{say('Post a photo in the community, ask what went wrong, or show off a new leaf. Topics cover indoor plants, balconies and plant help.', 'कम्युनिटी में फ़ोटो डालें, सवाल पूछें या नई पत्ती दिखाएँ। घर के पौधे, बालकनी और पौधों की मदद जैसे विषय हैं।')}</p></div>
      <div className={styles.grove}><img src="/garden/island.webp" alt="" width="600" height="600" loading="lazy" /><div><h2>{say('Play a little in Grove', 'Grove में थोड़ा खेलें')}</h2><p>{say('Short plant games earn points, and so does real care. Spend them on new looks for your Grove.', 'पौधों के छोटे खेलों से अंक मिलते हैं, और असली देखभाल से भी। उनसे अपने Grove का रूप बदलें।')}</p></div></div>
    </div></section>

    <section className={`${styles.wrap} ${styles.shop}`}>
      <div><h2>{say('Pots, soil and plant food', 'गमले, मिट्टी और खाद')}</h2><p>{say('Look through the garden shop without an account. It is in test mode for now, with sample products and prices, so no real money is taken.', 'बिना खाते के दुकान देखें। दुकान अभी टेस्ट मोड में है। उत्पाद और दाम नमूने हैं, इसलिए असली पैसे नहीं लिए जाते।')}</p><Link className={`${styles.button} ${styles.plain}`} href="/shop">{say('Browse the shop', 'दुकान देखें')}</Link></div>
      <img src="/garden/goods.webp" alt={say('Plant food, neem spray, pruning shears, potting mix, a watering can and other garden supplies', 'खाद, नीम स्प्रे, कैंची, पॉटिंग मिक्स, पानी का डिब्बा और बागवानी का दूसरा सामान')} width="1254" height="1254" loading="lazy" />
    </section>

    <section className={`${styles.wrap} ${styles.questions}`}><h2>{say('Before you sign up', 'खाता बनाने से पहले')}</h2><div>{([
      ['Is it free?', 'क्या यह मुफ़्त है?', 'Yes. A free account holds up to five plants. Premium removes that limit, and you can look at it from your account later.', 'हाँ। मुफ़्त खाते में पाँच पौधे तक जोड़ सकते हैं। Premium में यह सीमा नहीं है, और उसे बाद में अपने खाते से देख सकते हैं।'],
      ['Will it tell me to water every day?', 'क्या यह रोज़ पानी देने को कहेगा?', 'No. A reminder asks you to check the soil. If it is still damp, you say so and Pnapana asks again later.', 'नहीं। याद दिलाने का मतलब मिट्टी जाँचना है। मिट्टी गीली हो तो बता दें, Pnapana बाद में फिर पूछेगा।'],
      ['Where do reminders appear?', 'याद कहाँ दिलाया जाता है?', 'On your Today page when you open Pnapana. You can also save upcoming checks to your own calendar.', 'Pnapana खोलने पर आपके आज के पन्ने पर। आने वाली जाँचें अपने कैलेंडर में भी सहेज सकते हैं।'],
      ['Can the plant name or diagnosis be wrong?', 'क्या पौधे का नाम या जाँच गलत हो सकती है?', 'Yes. Treat them as suggestions, and look at the plant before you act.', 'हाँ। इन्हें सुझाव मानें और कुछ करने से पहले पौधे को देखें।'],
    ] as [string, string, string, string][]).map(([q, qHi, a, aHi]) => <details key={q}><summary>{say(q, qHi)}<Icon name="Plus" size={22} /></summary><p>{say(a, aHi)}</p></details>)}</div></section>

    <section className={styles.start}><div className={styles.wrap}><h2>{say('Start with one pot', 'एक गमले से शुरू करें')}</h2><p>{say('All you need is a name, an email and a password.', 'बस नाम, ईमेल और पासवर्ड चाहिए।')}</p><div className={styles.actions}><Link className={styles.button} href={SIGN_UP}>{say('Create free account', 'मुफ़्त खाता बनाएँ')}</Link><Link className={`${styles.button} ${styles.ghost}`} href="/login">{say('Sign in', 'साइन इन करें')}</Link></div></div></section>
  </div>;
}

/** A sample of the Today page. Doing a job changes that plant's frame and grows the vine. */
function Morning({ say }: { say: Say }) {
  const [done, setDone] = useState<number[]>([]);
  const all = done.length === JOBS.length;
  return <section id="features" className={`${styles.wrap} ${styles.morning}`}>
    <div className={styles.lead}><h2>{say('Try a morning of plant care', 'एक सुबह की देखभाल आज़माएँ')}</h2><p>{say('This is a sample garden. Do each job and watch the frames turn green.', 'यह नमूना बगीचा है। हर काम करें और फ़्रेम को हरा होते देखें।')}</p></div>
    <div className={styles.try}>
      <div className={styles.page}><Vine done={done.length} total={JOBS.length} />
        <h3>{say('Today’s page', 'आज का पन्ना')}</h3>
        <p aria-live="polite">{all ? say('All done, the page is in flower.', 'सब हो गया, पन्ना खिल उठा है।') : say(`${done.length} of ${JOBS.length} done`, `${JOBS.length} में से ${done.length} पूरे`)}</p>
        <ul>{JOBS.map(j => { const ok = done.includes(j.kind); return <li key={j.kind} className={ok ? styles.finished : ''}><Icon name={ok ? 'Check' : j.icon} size={22} /><div><strong>{say(...j.title)}</strong><span>{say(...j.detail)}</span></div>
          <button type="button" aria-pressed={ok} aria-label={`${say(...j.action)}: ${say(...j.title)}`} onClick={() => setDone(d => (ok ? d.filter(k => k !== j.kind) : [...d, j.kind]))}>{ok ? say('Undo', 'वापस लें') : say(...j.action)}</button></li>; })}</ul>
      </div>
      <ul className={styles.frames}>{JOBS.map(j => { const ok = done.includes(j.kind); return <li key={j.kind} className={ok ? '' : styles[j.state]}><img src={kindPlate(j.kind)} alt="" width="360" height="360" /><strong>{say(...j.title)}</strong><span>{ok ? say('No alerts', 'सब ठीक') : say(...j.status)}</span></li>; })}</ul>
    </div>
  </section>;
}

/** The same first checks the Plant Doctor gives. */
function Symptoms({ say, hi }: { say: Say; hi: boolean }) {
  const [key, setKey] = useState('yellow');
  const t = (text: string) => (hi && HI[text]) || text;
  return <section className={`${styles.wrap} ${styles.doctor}`}>
    <div><h2>{say('What are you seeing?', 'क्या दिख रहा है?')}</h2><p>{say('Pick a sign of trouble to see what Plant Doctor asks you to check first.', 'कोई लक्षण चुनें और देखें कि प्लांट डॉक्टर सबसे पहले क्या जाँचने को कहता है।')}</p>
      <div className={styles.signs} role="group" aria-label={say('Signs of trouble', 'परेशानी के लक्षण')}>{SYMPTOMS.map(([id, label, icon]) => <button key={id} type="button" aria-pressed={key === id} onClick={() => setKey(id)}><Icon name={icon} size={20} />{t(label)}</button>)}</div></div>
    <div className={styles.answer} aria-live="polite"><h3>{t(GUIDANCE[key][0])}</h3><p>{t(GUIDANCE[key][1])}</p><p>{say('With an account you can save this as a follow-up and compare photos until the plant recovers.', 'खाता होने पर इसे सहेजकर दोबारा जाँच सकते हैं और पौधे के ठीक होने तक फ़ोटो मिला सकते हैं।')}</p></div>
  </section>;
}
