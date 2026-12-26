'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ShoppingBag, Sparkles, ArrowRight, BookOpen, Camera, Check, ChevronDown, CloudSun, Droplets, Flower2, Leaf, MapPin, MessageCircle, ScanLine, Sprout, Sun, Users } from 'lucide-react';
import MarketingNav from '@/components/MarketingNav';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import styles from './LandingRefresh.module.css';

export default function LandingPage() {
  const { language, setLanguage, t } = useLanguage();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [careContext, setCareContext] = useState(0);
  useEffect(() => setIsLoggedIn(Boolean(localStorage.getItem('user'))), []);
  const hi = language === 'hi';
  const copy = (en: string, hindi: string) => hi ? hindi : en;
  const startHref = isLoggedIn ? '/dashboard' : '/login?mode=signup';
  const startLabel = isLoggedIn ? copy('Open my garden', 'अपना बगीचा खोलें') : copy('Start my garden', 'अपना बगीचा शुरू करें');
  const steps = [
    { icon: ScanLine, title: copy('Meet your plant.', 'अपने पौधे को जानें।'), text: copy('Take photos of the whole plant, a leaf and its stem or flower. Review the AI identification before adding it to your garden.', 'पूरे पौधे, पत्ती और तने या फूल की फोटो लें। बगीचे में जोड़ने से पहले AI की पहचान की समीक्षा करें।'), note: copy('Three photos. A clearer picture.', 'तीन फोटो। बेहतर पहचान।') },
    { icon: Sun, title: copy('Find its happy place.', 'उसके लिए सही जगह चुनें।'), text: copy('Confirm where it grows, the light it gets, and its pot and soil conditions. A photo can identify a plant; your growing spot makes its care personal.', 'पौधा कहाँ है, कितनी रोशनी मिलती है और गमले व मिट्टी की स्थिति की पुष्टि करें। इन बातों से देखभाल आपके पौधे के मुताबिक बनती है।'), note: copy('Your plant. Your actual space.', 'आपका पौधा। आपकी असली जगह।') },
    { icon: Sprout, title: copy('Know the next step.', 'अगला कदम समझें।'), text: copy('Keep its saved care plan, check local weather guidance and record what you do. Build a routine around your plant’s needs.', 'देखभाल की योजना सहेजें, स्थानीय मौसम की सलाह देखें और अपना काम दर्ज करें। पौधे की जरूरतों के हिसाब से दिनचर्या बनाएँ।'), note: copy('Small actions, over time.', 'छोटे कदम, हर दिन।') },
  ];
  const contexts = [
    { icon: Leaf, label: copy('The plant', 'पौधा'), title: copy('Start with the species.', 'शुरुआत पौधे की प्रजाति से।'), text: copy('A Monstera and a cactus don’t need the same routine. The saved care plan brings together species guidance for watering, light, soil and feeding.', 'मॉन्स्टेरा और कैक्टस की जरूरतें अलग होती हैं। सहेजी गई योजना में प्रजाति के अनुसार पानी, रोशनी, मिट्टी और खाद की सलाह मिलती है।'), heading: copy('Understand its preferences', 'उसकी जरूरतों को समझें'), advice: copy('For this Monstera example, bright indirect light is a useful starting point. Check the actual growing spot before choosing a position.', 'इस मॉन्स्टेरा के उदाहरण में तेज़ अप्रत्यक्ष रोशनी एक शुरुआती सुझाव है। जगह चुनने से पहले वहाँ की असली स्थिति देखें।'), tag: copy('Species guidance', 'प्रजाति की जानकारी') },
    { icon: Sun, label: copy('The growing spot', 'उसकी जगह'), title: copy('Make room for real life.', 'असली जगह के मुताबिक देखभाल।'), text: copy('Indoor or outdoor, direct sun or filtered light, drainage and soil moisture: your setup helps turn general advice into something useful at home.', 'घर के अंदर या बाहर, सीधी या छनकर आती धूप, पानी की निकासी और मिट्टी की नमी—ये बातें सामान्य सलाह को आपके घर के लिए उपयोगी बनाती हैं।'), heading: copy('Observe before you water', 'पानी देने से पहले जाँचें'), advice: copy('If the soil is still moist, wait and check again. A soil-check reminder is a prompt to observe, not an instruction to add water.', 'अगर मिट्टी अभी नम है तो रुकें और दोबारा जाँचें। मिट्टी जाँचने का रिमाइंडर पानी देने का निर्देश नहीं है।'), tag: copy('Growing conditions', 'उगने की परिस्थितियाँ') },
    { icon: CloudSun, label: copy('The local weather', 'स्थानीय मौसम'), title: copy('Let the forecast inform care.', 'मौसम को ध्यान में रखकर देखभाल।'), text: copy('Choose your city or use your current location with permission. Current conditions and forecasts add context for heat, rain, cold, UV and wind.', 'अपना शहर चुनें या अनुमति देकर वर्तमान लोकेशन इस्तेमाल करें। अभी का मौसम और पूर्वानुमान गर्मी, बारिश, ठंड, UV और हवा की जानकारी जोड़ते हैं।'), heading: copy('Rain outside ≠ wet soil inside', 'बाहर बारिश ≠ अंदर गीली मिट्टी'), advice: copy('Expected rain matters for exposed outdoor plants. An indoor Monstera still needs its own soil check; outdoor weather cannot measure your room.', 'बारिश का पूर्वानुमान खुले में रखे पौधों के लिए मायने रखता है। अंदर के मॉन्स्टेरा की मिट्टी अलग से जाँचें; बाहर का मौसम कमरे की स्थिति नहीं बता सकता।'), tag: copy('Weather-aware guidance', 'मौसम के अनुसार सलाह') },
  ];
  const features = [
    { icon: BookOpen, title: copy('A journal that grows with you', 'आपके साथ बढ़ती डायरी'), text: copy('Keep growth photos, notes and care history together. Look back at the changes that are easy to miss day to day.', 'बढ़त की फोटो, नोट्स और देखभाल का इतिहास साथ रखें। रोज़ नजर न आने वाले बदलाव भी देख पाएँ।') },
    { icon: CloudSun, title: copy('Your local weather, in context', 'आपके इलाके के मौसम की जानकारी'), text: copy('See current conditions, hourly and seven-day forecasts. Refresh weather for your chosen location whenever you need.', 'अभी का मौसम, हर घंटे और सात दिनों का पूर्वानुमान देखें। जरूरत होने पर चुनी हुई लोकेशन का मौसम रिफ्रेश करें।') },
    { icon: Flower2, title: copy('A more thoughtful nursery visit', 'नर्सरी में सोच-समझकर चुनाव'), text: copy('Explore whether a plant suits your space, light and household before bringing it home.', 'पौधा घर लाने से पहले देखें कि वह आपकी जगह, रोशनी और घर की जरूरतों के लिए उपयुक्त है या नहीं।') },
    { icon: Users, title: copy('Room to grow together', 'साथ सीखने की जगह'), text: copy('Explore the community, share plant moments and learn from other people’s growing journeys.', 'कम्युनिटी देखें, अपने पौधों की बातें साझा करें और दूसरों के अनुभवों से सीखें।') },
    { icon: MessageCircle, title: copy('A conversation about your plants', 'अपने पौधों के बारे में बातचीत'), text: copy('Ask the AI Garden Manager about your registered plants with care and weather context. Available with Premium.', 'अपने पौधों, उनकी देखभाल और मौसम के बारे में AI Garden Manager से पूछें। Premium में उपलब्ध।') },
    { icon: Droplets, title: copy('Care you can keep up with', 'देखभाल जो आप निभा सकें'), text: copy('Use care reminders and vacation planning to stay organised, with soil checks at the heart of watering decisions.', 'रिमाइंडर और छुट्टियों की योजना से देखभाल व्यवस्थित रखें। पानी देने के फैसले में मिट्टी की जाँच को महत्व दें।') },
  ];
  const faqs = [
    { q: copy('What happens after I scan a plant?', 'पौधे को स्कैन करने के बाद क्या होता है?'), a: copy('Pnapana suggests an identification from your photos. Review or correct it, confirm the growing spot, then add the plant. Its saved care plan stays on the plant page alongside daily guidance and care history.', 'Pnapana आपकी फोटो से पौधे की पहचान सुझाता है। उसकी समीक्षा या सुधार करें, उगने की जगह की पुष्टि करें और पौधा जोड़ें। उसकी योजना, रोज़ की सलाह और देखभाल का इतिहास पौधे के पेज पर रहता है।') },
    { q: copy('Why does scanning ask for three photos?', 'स्कैन करने के लिए तीन फोटो क्यों चाहिए?'), a: copy('A whole-plant photo, a leaf close-up and a stem or flower view show different identifying details. Use three clear, distinct photos of the same plant. Identification can still be wrong, so you can review and correct the result.', 'पूरे पौधे, पत्ती के क्लोज़-अप और तने या फूल की फोटो अलग-अलग पहचान के संकेत देती हैं। उसी पौधे की तीन साफ और अलग फोटो लें। पहचान में गलती हो सकती है, इसलिए परिणाम की समीक्षा और सुधार कर सकते हैं।') },
    { q: copy('Do I have to share my location?', 'क्या लोकेशन साझा करना जरूरी है?'), a: copy('No. You can choose a city manually. Use Current Location requests browser permission when you choose it. Refresh Weather updates the forecast for your selected location; it does not continuously track you.', 'नहीं। आप शहर खुद चुन सकते हैं। वर्तमान लोकेशन चुनने पर ब्राउज़र अनुमति माँगता है। मौसम रिफ्रेश करने से चुने हुए स्थान का पूर्वानुमान बदलता है; आपकी लगातार ट्रैकिंग नहीं होती।') },
    { q: copy('Will the care plan change every day?', 'क्या देखभाल की योजना रोज़ बदलती है?'), a: copy('The saved plan keeps the plant’s core care guidance consistent. Daily advice can change with available weather and growing conditions. A different day does not automatically mean more water—check the soil and the plant first.', 'सहेजी गई योजना पौधे की मुख्य जरूरतों की सलाह स्थिर रखती है। उपलब्ध मौसम और उगने की परिस्थितियों से रोज़ की सलाह बदल सकती है। नया दिन होने का मतलब पानी देना नहीं है—पहले मिट्टी और पौधे को देखें।') },
    { q: copy('Can I start with just one indoor plant?', 'क्या मैं एक इनडोर पौधे से शुरू कर सकता हूँ?'), a: copy('Absolutely. Start with one plant and its real growing spot. Indoor light, drainage and soil moisture matter; outdoor weather adds context but does not replace what you observe at home.', 'बिल्कुल। एक पौधे और उसकी असली जगह से शुरू करें। अंदर की रोशनी, पानी की निकासी और मिट्टी की नमी जरूरी हैं। बाहर के मौसम के साथ घर में अपनी जाँच भी करें।') },
  ];
  const selected = contexts[careContext];

  return (
    <div className={styles.page}>
      <a href="#home-content" className={styles.skipLink}>{copy('Skip to content', 'मुख्य जानकारी पर जाएँ')}</a>
      <MarketingNav labels={{ explore: t('nav.explore'), about: t('nav.about'), careGuide: t('nav.careGuide'), contact: t('nav.contact'), signIn: t('nav.signIn'), getStarted: copy('Get Started', 'शुरू करें'), dashboard: t('nav.dashboard') }} />
      <div id="home-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <div className={styles.heroTopline}>
            <span className={styles.eyebrow}><Sprout size={16} aria-hidden="true" /> {copy('A LITTLE KNOWLEDGE. A GREENER HOME.', 'थोड़ी समझ। हरा-भरा घर।')}</span>
            <div className={styles.languageSwitch} role="group" aria-label="Language / भाषा">
              <button type="button" aria-pressed={!hi} onClick={() => setLanguage('en')} lang="en">EN</button>
              <span aria-hidden="true">/</span>
              <button type="button" aria-pressed={hi} onClick={() => setLanguage('hi')} lang="hi">हिन्दी</button>
            </div>
          </div>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <h1 id="landing-title">{hi ? <>अपने पौधे को जानें।<br /><em>साथ बढ़ें।</em></> : <>Know your plant.<br /><em>Grow together.</em></>}</h1>
              <p>{copy('From “what plant is this?” to “what does it need today?” Scan your plant, find its growing spot and build a care routine informed by your local weather.', '“यह कौन-सा पौधा है?” से “आज इसे क्या चाहिए?” तक। पौधा स्कैन करें, उसकी जगह तय करें और स्थानीय मौसम को ध्यान में रखकर देखभाल की दिनचर्या बनाएँ।')}</p>
              <div className={styles.heroActions}>
                <Link href={startHref} className={styles.primaryCta}>{startLabel} <ArrowRight size={19} aria-hidden="true" /></Link>
                <a href="#how-it-works" className={styles.textLink}>{copy('See how it works', 'देखें कैसे काम करता है')} <ArrowDown size={17} aria-hidden="true" /></a>
              </div>
              <p className={styles.heroNote}><Check size={16} aria-hidden="true" /> {copy('Your plant. Your space. A more informed next step.', 'आपका पौधा। आपकी जगह। सोच-समझकर अगला कदम।')}</p>
            </div>
            <figure className={styles.heroPortrait}>
              <img src="/plants/monstera.webp" alt={copy('A Monstera with large, split green leaves', 'बड़ी हरी और कटी हुई पत्तियों वाला मॉन्स्टेरा')} width="720" height="900" fetchPriority="high" />
              <div className={styles.portraitLabel}><ScanLine size={19} aria-hidden="true" /> {copy('A new leaf starts here', 'एक नई शुरुआत यहाँ से')}</div>
              <figcaption><div><span>{copy('MEET MONSTERA', 'मिलिए मॉन्स्टेरा से')}</span><strong>Monstera deliciosa</strong></div><Leaf size={30} strokeWidth={1.3} aria-hidden="true" /></figcaption>
            </figure>
          </div>
          <div className={styles.productStrip}><span>{copy('A HOME FOR YOUR WHOLE PLANT JOURNEY', 'पौधे के पूरे सफर के लिए एक जगह')}</span><p><Camera size={17} aria-hidden="true" /> {copy('Identify', 'पहचानें')} <i aria-hidden="true">/</i><Sun size={17} aria-hidden="true" /> {copy('Understand', 'समझें')} <i aria-hidden="true">/</i><Sprout size={17} aria-hidden="true" /> {copy('Care & grow', 'देखभाल और बढ़त')}</p></div>
        </section>

        <nav className={styles.gardenLinks} aria-label={copy('Garden tools', 'बगीचे के साधन')}>
          <Link href={isLoggedIn ? '/garden-manager/' : '/login/?return=manager'}>
            <Sparkles aria-hidden="true" />
            <span><strong>{copy('Garden AI', 'गार्डन AI')}</strong>
              {copy('Ask about your plants and their care', 'अपने पौधों की देखभाल के बारे में पूछें')}</span>
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link href="/shop/">
            <ShoppingBag aria-hidden="true" />
            <span><strong>{copy('Garden shop', 'बगीचे की दुकान')}</strong>
              {copy('Find plant food, soil and tools', 'खाद, मिट्टी और औज़ार देखें')}</span>
            <ArrowRight aria-hidden="true" />
          </Link>
        </nav>

        <section id="how-it-works" className={styles.section} aria-labelledby="steps-title">
          <div className={styles.sectionHeading}><span className={styles.eyebrow}>{copy('01 / FROM SCAN TO ROUTINE', '01 / स्कैन से दिनचर्या तक')}</span><h2 id="steps-title">{copy('A good beginning.\nA better everyday.', 'अच्छी शुरुआत। बेहतर दिनचर्या।')}</h2><p>{copy('You don’t need to know everything about plants. Start by getting to know yours.', 'पौधों के बारे में सब कुछ जानना जरूरी नहीं। शुरुआत अपने पौधे को समझने से करें।')}</p></div>
          <div className={styles.stepGrid}>{steps.map(({ icon: Icon, title, text, note }, index) => <article className={styles.step} key={index}><div className={styles.stepTop}><Icon size={27} strokeWidth={1.5} aria-hidden="true" /><span>0{index + 1}</span></div><h3>{title}</h3><p>{text}</p><small>{note}</small></article>)}</div>
        </section>

        <section className={styles.intelligence} aria-labelledby="intelligence-title">
          <div className={styles.intelligenceInner}>
            <div className={styles.intelligenceIntro}><span className={styles.eyebrow}>{copy('02 / CARE WITH CONTEXT', '02 / परिस्थितियों के अनुसार देखभाल')}</span><h2 id="intelligence-title">{copy('Because no two\ngrowing spots are alike.', 'क्योंकि हर जगह की परिस्थितियाँ अलग हैं।')}</h2><p>{copy('A useful care plan connects what your plant is, where it lives and what’s happening outside.', 'उपयोगी योजना पौधे की पहचान, उसकी जगह और बाहर के मौसम को साथ समझती है।')}</p></div>
            <div className={styles.contextButtons} role="group" aria-label={copy('Explore what informs plant care', 'देखें पौधे की देखभाल किन बातों पर निर्भर है')}>{contexts.map(({ icon: Icon, label }, index) => <button key={index} type="button" aria-pressed={careContext === index} aria-controls="care-explanation" onClick={() => setCareContext(index)}><Icon size={19} aria-hidden="true" />{label}</button>)}</div>
            <div id="care-explanation" className={styles.careExplanation} aria-live="polite" aria-atomic="true">
              <div className={styles.contextCopy}><h3>{selected.title}</h3><p>{selected.text}</p><a href="#questions" className={styles.textLink}>{copy('A few things worth knowing', 'कुछ जरूरी बातें जानें')} <ArrowRight size={17} aria-hidden="true" /></a></div>
              <aside className={styles.carePreview} aria-label={copy('Illustrative care example', 'देखभाल का उदाहरण')}><div className={styles.previewHeader}><span><Leaf size={18} aria-hidden="true" /> {copy('Monstera / care notes', 'मॉन्स्टेरा / देखभाल नोट्स')}</span><small>{copy('EXAMPLE', 'उदाहरण')}</small></div><span className={styles.previewTag}>{selected.tag}</span><h4>{selected.heading}</h4><p>{selected.advice}</p><div className={styles.previewFoot}><Check size={16} aria-hidden="true" />{copy('Observe your plant before acting.', 'कदम उठाने से पहले अपने पौधे को देखें।')}</div></aside>
            </div>
            <p className={styles.exampleNote}>{copy('An illustration of how guidance works, not a live forecast or a personal care plan.', 'यह सलाह का उदाहरण है, लाइव मौसम या आपकी व्यक्तिगत देखभाल की योजना नहीं।')}</p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="features-title">
          <div className={styles.sectionHeading}><span className={styles.eyebrow}>{copy('03 / MORE THAN A PLANT SCANNER', '03 / पौधे की पहचान से आगे')}</span><h2 id="features-title">{copy('For every chapter\nof plant parenthood.', 'पौधों के साथ हर सफर में।')}</h2><p>{copy('The first scan is just the start. Keep the little details that make your garden yours.', 'पहला स्कैन सिर्फ शुरुआत है। अपने बगीचे की छोटी-छोटी बातें एक जगह सहेजें।')}</p></div>
          <div className={styles.featureGrid}>{features.map(({ icon: Icon, title, text }) => <article className={styles.feature} key={title}><Icon size={26} strokeWidth={1.5} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}</div>
        </section>

        <section className={styles.mission} aria-labelledby="mission-title"><img src="/plants/interior.webp" width="1100" height="820" loading="lazy" alt={copy('Houseplants growing together by a window', 'खिड़की के पास रखे घर के पौधे')} /><div className={styles.missionCopy}><span className={styles.eyebrow}>{copy('WHY PNAPANA EXISTS', 'PNAPANA का उद्देश्य')}</span><h2 id="mission-title">{copy('Less guesswork.\nMore growing.', 'कम अंदाज़े। बेहतर देखभाल।')}</h2><p>{copy('A new leaf is a small thing that can make your whole day. We’re building Pnapana to make those moments easier to nurture—with plant knowledge, local weather and your own observations in one place.', 'एक नई पत्ती आपका पूरा दिन अच्छा बना सकती है। Pnapana ऐसे पलों की देखभाल आसान बनाने के लिए है—पौधों की जानकारी, स्थानीय मौसम और आपकी जाँच एक जगह।')}</p><p>{copy('Whether it’s one pot by the window or a balcony full of green, there’s room to start where you are.', 'खिड़की पर एक गमला हो या हरी-भरी बालकनी, शुरुआत वहीं से करें जहाँ आप हैं।')}</p><Link href="/about" className={styles.textLink}>{copy('Get to know Pnapana', 'Pnapana को जानें')} <ArrowRight size={17} aria-hidden="true" /></Link></div></section>

        <section id="questions" className={`${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title"><div className={styles.faqIntro}><span className={styles.eyebrow}>{copy('BEFORE YOU PLANT THE FIRST SEED', 'शुरू करने से पहले')}</span><h2 id="faq-title">{copy('Curious?\nThat’s a good start.', 'सवाल हैं? अच्छी शुरुआत है।')}</h2><p>{copy('A few answers before you begin.', 'शुरुआत से पहले कुछ जवाब।')}</p><Link href="/contact" className={styles.textLink}>{copy('Ask us something else', 'कोई और सवाल पूछें')} <ArrowRight size={17} aria-hidden="true" /></Link></div><div className={styles.faqList}>{faqs.map(({ q, a }) => <details key={q}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>)}</div></section>

        <section className={styles.finalCta} aria-labelledby="start-title"><Sprout size={36} strokeWidth={1.4} aria-hidden="true" /><span className={styles.eyebrow}>{copy('ONE PLANT IS A BEAUTIFUL START', 'एक पौधा, एक खूबसूरत शुरुआत')}</span><h2 id="start-title">{copy('Your next chapter\nlooks a little greener.', 'आपका अगला कदम, थोड़ा और हरा-भरा।')}</h2><p>{copy('Get to know your plant. Give it a place to grow.', 'अपने पौधे को जानें। उसे बढ़ने की जगह दें।')}</p><Link href={startHref} className={styles.primaryCta}>{startLabel}<ArrowRight size={19} aria-hidden="true" /></Link><span className={styles.finalNote}><MapPin size={14} aria-hidden="true" />{copy('Made for your plants, wherever you grow.', 'आपके पौधों के लिए, जहाँ भी आप उगाएँ।')}</span></section>
      </div>
    </div>
  );
}
