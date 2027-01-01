/* Soil-first care guidance: weather and species adjust the advice, never water on a timer alone. */
import { addDays, CareEntry, CareKind, dayNumber } from './daily';

export type Group = 'herb' | 'leaf' | 'sun' | 'dry' | 'unknown';
export type Species = { en: string; hi: string; group: Group; tip: [string, string] };

export const SPECIES: Species[] = [
  { en: 'Tulsi', hi: 'तुलसी', group: 'herb', tip: ['Give it several hours of sun and keep the soil lightly moist.', 'कई घंटे धूप दें और मिट्टी में हल्की नमी रखें।'] },
  { en: 'Money plant', hi: 'मनी प्लांट', group: 'leaf', tip: ['Choose bright, indirect light. Avoid strong afternoon sun.', 'तेज़ सीधी धूप से बचाकर उजाले में रखें।'] },
  { en: 'Rose', hi: 'गुलाब', group: 'sun', tip: ['Choose a sunny, airy spot. Check under leaves for pests.', 'हवादार और धूप वाली जगह रखें। पत्तों के नीचे कीड़े देखें।'] },
  { en: 'Mogra', hi: 'मोगरा', group: 'sun', tip: ['Give it morning sun and good drainage.', 'सुबह की धूप दें और पानी निकलने का रास्ता खुला रखें।'] },
  { en: 'Aparajita', hi: 'अपराजिता', group: 'sun', tip: ['Give the vine a sunny spot and a support to climb.', 'धूप में रखें और बेल को चढ़ने के लिए सहारा दें।'] },
  { en: 'Cherry tomato', hi: 'चेरी टमाटर', group: 'herb', tip: ['Use a roomy pot with support and keep moisture even.', 'बड़े गमले में सहारा दें और नमी एक समान रखें।'] },
  { en: 'Basil', hi: 'बेसिल', group: 'herb', tip: ['Give it sun and do not let the root ball dry out completely.', 'धूप दें और जड़ों की मिट्टी पूरी तरह सूखने न दें।'] },
  { en: 'Snake plant', hi: 'स्नेक प्लांट', group: 'dry', tip: ['Let the mix dry through. Avoid water in the leaf bases.', 'मिट्टी गहराई तक सूखने दें। पत्तों के बीच पानी न भरें।'] },
  { en: 'Aloe vera', hi: 'एलोवेरा', group: 'dry', tip: ['Choose bright light and free-draining soil.', 'उजाले और पानी आसानी से निकालने वाली मिट्टी में रखें।'] },
  { en: 'Curry leaf', hi: 'करी पत्ता', group: 'sun', tip: ['Choose a warm sunny spot, protected from cold wind.', 'ठंडी हवा से बचाकर धूप में रखें।'] },
  { en: 'Jade', hi: 'जेड', group: 'dry', tip: ['Give bright light and let the soil dry between waterings.', 'उजाले में रखें और पानी के बीच मिट्टी सूखने दें।'] },
  { en: 'Hibiscus', hi: 'गुड़हल', group: 'sun', tip: ['Give it plenty of sun and check new shoots for insects.', 'धूप दें और नई कोंपलों पर कीड़े देखें।'] },
  { en: 'Mint', hi: 'पुदीना', group: 'herb', tip: ['Keep evenly moist with shelter from strong afternoon heat.', 'नमी बनाए रखें और दोपहर की कड़ी धूप से बचाएँ।'] },
];

const KEYWORDS: [RegExp, Group][] = [
  [/snake|sansevieria|trifasciata|aloe|jade|crassula|cact|succulent|zz plant|zamioculcas/i, 'dry'],
  [/tulsi|ocimum|basil|mint|mentha|tomato|coriander/i, 'herb'],
  [/money|pothos|epipremnum|monstera|philodendron|peace|spathiphyllum|fern|ficus|fig/i, 'leaf'],
  [/rose|rosa|mogra|jasmin|hibiscus|curry|murraya|aparajita|clitoria|marigold|bougain/i, 'sun'],
];
export const groupOf = (species: string): Group => KEYWORDS.find(([re]) => re.test(species))?.[1] ?? 'unknown';
export const speciesInfo = (name: string) => SPECIES.find(s => name.toLowerCase().includes(s.en.toLowerCase()));

export type CarePlant = { id: number; name: string; species: string; image_url?: string; water_freq?: number | string; last_watered?: string | null; placement?: string | null };
export type Sky = { high: number; low: number; rain: number; manual?: boolean } | null;

export const isIndoor = (p: CarePlant) => /indoor/i.test(p.placement || '');

export function careStatus(p: CarePlant, today: string, log: CareEntry[], sky: Sky) {
  const checks = log.filter(e => e.plantId === Number(p.id) && e.kind !== 'fed' && e.kind !== 'repot');
  const last = checks[0];
  const watered = p.last_watered ? new Date(p.last_watered.replace(' ', 'T')) : null;
  const wateredDay = watered && !Number.isNaN(watered.getTime()) ? new Date(watered.getTime() + 19800000).toISOString().slice(0, 10) : '';
  const since = [wateredDay, last?.date || ''].sort().pop() || '';
  const group = groupOf(p.species);
  const heat = !isIndoor(p) && !!sky && sky.high >= 36;
  const gap = heat || last?.kind === 'wet' ? 1 : Math.max(1, Number(p.water_freq) || (group === 'dry' ? 7 : 2));
  const due = last?.kind === 'pending' || !since || dayNumber(today) - dayNumber(since) >= gap;
  return { due, gap, next: since ? addDays(since, gap) : today, last, group, heat };
}

export function weatherAdvice(p: CarePlant, sky: Sky, hi: boolean) {
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const indoor = isIndoor(p);
  if (sky && indoor && sky.rain >= 60) return tr('Rain won’t reach an indoor pot. Check the soil by hand.', 'घर के अंदर के गमले तक बारिश नहीं पहुँचेगी। हाथ से मिट्टी देखें।');
  if (sky && !indoor && sky.rain >= 60) return tr('Rain may reach this pot. Keep drainage holes clear and check the soil after rain.', 'बारिश गमले तक पहुँच सकती है। छेद साफ़ रखें और बारिश के बाद मिट्टी देखें।');
  if (sky && !indoor && sky.high >= 36) return tr('A hot day is expected. Check the soil before the afternoon heat.', 'आज गर्मी है। दोपहर से पहले मिट्टी देखें।');
  if (sky && !indoor && sky.low <= 9) return tr('A cold night is forecast. Shelter tender plants from chilly wind.', 'रात ठंडी होगी। नाज़ुक पौधों को ठंडी हवा से बचाएँ।');
  return indoor
    ? tr('Indoor soil can stay moist longer. Feel below the surface before watering.', 'घर के अंदर मिट्टी देर तक नम रह सकती है। पानी से पहले अंदर की नमी देखें।')
    : tr('Feel the soil before watering.', 'पानी देने से पहले मिट्टी छूकर देखें।');
}

export type Soil = 'dry' | 'through' | 'moist' | 'wet';
export type Decision = { kind: CareKind | 'again'; title: string; text: string };

export function soilDecision(p: CarePlant, soil: Soil, today: string, log: CareEntry[], sky: Sky, hi: boolean): Decision {
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const group = groupOf(p.species);
  if (soil === 'wet') return { kind: 'wet', title: tr('Let it drain', 'पानी निकलने दें'), text: tr('Skip watering. Empty the saucer and check for trapped water. Shelter the pot from heavy rain.', 'पानी न दें। तश्तरी खाली करें और निकासी देखें। तेज़ बारिश से बचाएँ।') };
  if (soil === 'moist') return { kind: 'moist', title: tr('Skip watering', 'अभी पानी न दें'), text: tr('There’s still moisture around the roots. Let the soil dry a little before checking again.', 'मिट्टी में अभी नमी है। थोड़ी सूखने पर दोबारा जाँचें।') };
  if (group === 'dry' && soil !== 'through') return { kind: 'again', title: tr('Check deeper', 'गहराई तक जाँचें'), text: tr('Wait until the mix is dry throughout the pot.', 'गमले की मिट्टी गहराई तक सूखने दें।') };
  if (log.some(e => e.plantId === Number(p.id) && e.date === today && e.kind === 'watered')) return { kind: 'again', title: tr('Already watered today', 'आज पानी दे चुके हैं'), text: tr('Check deeper before adding more. Surface dryness can be misleading.', 'फिर से पानी देने से पहले अंदर की नमी देखें।') };
  if (sky && !isIndoor(p) && sky.rain >= 60) return { kind: 'watered', title: tr('Will the rain reach it?', 'क्या बारिश यहाँ पहुँचेगी?'), text: tr('If rain is about to reach the pot, check again afterwards. If rain misses it and the root zone is dry, water slowly and let it drain.', 'बारिश आने वाली हो तो बाद में जाँचें। अगर बारिश नहीं पहुँची और अंदर मिट्टी सूखी है तो धीरे पानी देकर निकलने दें।') };
  return { kind: 'watered', title: tr('Water at the base', 'जड़ के पास पानी दें'), text: tr('If the root zone is drying out too, water slowly until excess drains away. Then empty the saucer.', 'अंदर की मिट्टी भी सूखने लगी है तो धीरे पानी दें। अतिरिक्त पानी निकलने दें और तश्तरी खाली करें।') };
}

export const SYMPTOMS: { title: [string, string]; advice: [string, string] }[] = [
  { title: ['Yellow leaves', 'पीले पत्ते'], advice: ['Look for soggy soil, blocked drainage or a change in light. One older leaf turning yellow can be normal. Hold off on extra feed until you know more.', 'गीली मिट्टी, रुका पानी और रोशनी देखें। एक पुराना पत्ता पीला होना सामान्य हो सकता है। बिना कारण जाने खाद न बढ़ाएँ।'] },
  { title: ['Drooping', 'मुरझाना'], advice: ['Check moisture before adding water. Wet roots can also cause wilting. In harsh afternoon heat, offer temporary bright shade and check again when cooler.', 'पहले नमी देखें। गीली जड़ें भी मुरझा सकती हैं। तेज़ गर्मी में अस्थायी छाया दें और शाम को फिर देखें।'] },
  { title: ['Brown edges', 'भूरे किनारे'], advice: ['Look for recent changes in direct sun, watering or fertiliser. Watch new leaves over the next few days for fresh damage.', 'धूप, पानी और खाद में हुए बदलाव देखें। अगले कुछ दिन नई पत्तियों पर नज़र रखें।'] },
  { title: ['Spots or insects', 'धब्बे या कीड़े'], advice: ['Inspect stems and leaf undersides. Keep a plant with visible pests apart from other pots. Take a photo before treating it.', 'तने और पत्तों के नीचे देखें। कीड़े हों तो पौधा अलग रखें और पहले फ़ोटो लें।'] },
  { title: ['Should I feed it?', 'क्या खाद दूँ?'], advice: ['Look for active new growth and check drainage first. Check whether your potting mix already contains feed, and follow the product label for amount and interval.', 'नई बढ़त और निकासी पहले देखें। जाँचें कि मिट्टी में खाद पहले से है या नहीं, और पैक के निर्देश पढ़ें।'] },
  { title: ['Does it need a bigger pot?', 'क्या बड़ा गमला चाहिए?'], advice: ['Look for roots circling inside the pot or coming through the holes, especially if the mix dries unusually fast. If crowded, move up one pot size with drainage.', 'अगर मिट्टी तेज़ी से सूखती है तो देखें कि जड़ें छेद से निकल रही हैं या नहीं। जगह कम हो तो निकासी वाला थोड़ा बड़ा गमला लें।'] },
];
