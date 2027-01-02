/* The plant library, care rules and Grove questions. Ids match backend/garden_helper.php. */
import type { IconName } from './icons';

export type Moisture = 'fresh' | 'normal' | 'dry' | 'dryish' | 'unknown';
export type Light = 'sun' | 'filtered' | 'soft' | 'any';
export type Task = 'soil' | 'leaves' | 'turn' | 'review';
export type Kind = { id: number; name: string; alt: string; aliases: string; light: Light; moisture: Moisture; days: number; about: string; tip: string };

const LIBRARY: [string, string, string, Light, Moisture, number, string, string][] = [
  ["Tulsi","Holy basil","तुलसी tulasi ocimum tenuiflorum","sun","fresh",1,"A sunny balcony with gentle morning sun works well. Give the pot some shelter from intense afternoon heat.","Pinch back a growing tip above a pair of leaves for a bushier plant."],
  ["Money plant","Golden pothos","मनी प्लांट devil’s ivy epipremnum aureum pothos","filtered","normal",3,"Bright, indirect light brings out the gold in the leaves. It can also adapt to a less sunny room.","Turn the pot occasionally to keep new growth facing into the room."],
  ["Snake plant","Dracaena trifasciata","स्नेक प्लांट sansevieria mother in law","soft","dry",7,"It tolerates lower light and grows faster in a bright room away from harsh sun.","Give this succulent a pot with drainage. Keep water out of the centre of each cluster of leaves."],
  ["Monstera","Swiss cheese plant","मॉन्स्टेरा deliciosa","filtered","normal",4,"Place near a bright window with filtered light. Protect new leaves from strong afternoon sun.","A sturdy support gives the aerial roots something to hold onto as the plant climbs."],
  ["Hibiscus","China rose","गुड़हल गुडहल gudhal jaswand","sun","fresh",1,"A bright outdoor spot with several hours of sun will help it flower. Allow some protection in extreme heat.","Inspect the undersides of leaves and tender flower buds for pests."],
  ["Aloe vera","Aloe","घृतकुमारी एलोवेरा ghritkumari","sun","dry",6,"A bright windowsill with some sun is ideal. Introduce stronger light gradually.","Pick a pot with a drainage hole and a gritty mix that dries out quickly."],
  ["Peace lily","Spathiphyllum","पीस लिली","filtered","fresh",2,"Choose a spot with filtered daylight. Direct midday sun can damage the leaves.","Check the soil if the leaves droop. Wet soil and dry soil can both cause wilting."],
  ["Mint","Pudina","पुदीना pudhina mentha","sun","fresh",1,"Morning sun and a little afternoon shade suit a pot of mint.","Harvest the tips regularly and grow it in its own pot to keep runners contained."],
  ["Jade plant","Crassula ovata","जेड plant succulent","sun","dry",5,"Give jade a bright position with several hours of gentle sunlight.","Choose a pot with a wide base for heavy branches and a mix that drains quickly."],
  ["Rose","Gulab","गुलाब miniature rose rosa","sun","fresh",1,"Give a rose plenty of sunlight and space for air to move around the foliage.","Remove spent flowers with clean pruners and inspect new buds for aphids."],
  ["Spider plant","Chlorophytum comosum","स्पाइडर प्लांट airplane","filtered","normal",3,"A shelf near a bright window out of direct midday sun gives this plant room to trail.","Leave small plantlets on the stem until they start to form their own roots."],
  ["ZZ plant","Zamioculcas","ज़ीज़ी जेड जेड zanzibar gem","soft","dry",7,"A spot with some indirect daylight is enough. Growth slows in deeper shade.","Water-storing rhizomes help this plant handle a missed check. Empty any water left in the outer pot."],
  ["Rubber plant","Ficus elastica","रबर प्लांट rubber fig","filtered","normal",4,"Place near a window with bright, indirect light. Avoid sudden changes in exposure.","Wipe dusty leaves with a soft damp cloth, supporting each leaf from below."],
  ["Curry leaf","Kadi patta","कड़ी पत्ता कढ़ी पत्ता करी पत्ता kadhi patta kadi patta kari patta curry leaves murraya koenigii","sun","normal",2,"Pick a sunny, warm spot. Shelter from cold winds in winter.","Harvest small sprigs once your plant is established, leaving plenty of foliage for new growth."],
  ["Marigold","Genda","गेंदा gainda tagetes","sun","normal",2,"Give it an airy spot with several hours of direct sun to encourage flowers.","Remove faded flower heads to encourage more blooms."],
  ["Sweet basil","Italian basil","बेसिल sabja ocimum basilicum","sun","fresh",1,"Choose a sunny position with protection from extreme afternoon heat.","Pinch above a pair of leaves to encourage new shoots."],
  ["Rosemary","Salvia rosmarinus","रोज़मेरी gulmehendi","sun","dryish",3,"A sunny, breezy spot helps rosemary thrive in a container.","Use a pot with generous drainage. Check that the soil is drying between waterings."],
  ["Boston fern","Sword fern","फर्न nephrolepis","filtered","fresh",1,"Keep it in bright, filtered light and away from warm, dry draughts.","Keep the mix lightly moist and move away from direct air conditioning."],
  ["Other plant","Custom plant","other unknown custom","any","unknown",3,"Record the conditions in your space. Check the label or ask a nursery to confirm the species.","Observe the pot and leaves regularly while you learn what your plant needs."],
];
export const KINDS: Kind[] = LIBRARY.map(([name, alt, aliases, light, moisture, days, about, tip], id) => ({ id, name, alt, aliases, light, moisture, days, about, tip }));
export const OTHER = 18;
/** The photograph, used in games and posts. */
export const kindPhoto = (id: number) => (id < OTHER ? `/garden/plant-${id}.webp` : '');
/** The painted plate, used wherever a plant is shown as part of the album. */
export const kindPlate = (id: number) => (id < OTHER ? `/garden/plate-${id}.webp` : '');

export const LIGHTS: Record<Light, string> = {
  sun: "Direct sun",
  filtered: "Bright indirect light",
  soft: "Lower light",
  any: "Light varies",
};
export const WATER: Record<Moisture, string> = {
  fresh: "Check just below the surface. Water when the top starts to feel dry. Keep the mix lightly moist and let excess water drain.",
  normal: "Feel the top 2–3 cm of soil. Once this layer is dry, water slowly and let the pot drain.",
  dry: "Let the potting mix dry out fully before watering. Feel deeper into the pot or check its weight. A dry surface alone can be misleading.",
  dryish: "Let the top few centimetres of soil dry out before watering. Make sure the pot drains freely.",
  unknown: "Check the soil and the plant label. Water needs vary by species, so confirm the plant before deciding when to water.",
};
export const TASKS: Record<Task, { name: string; icon: IconName; done: string }> = {
  soil: {"name":"Check soil","icon":"Droplet","done":"Soil checked"},
  leaves: {"name":"Inspect leaves","icon":"Leaf","done":"Leaves checked"},
  turn: {"name":"Rotate pot","icon":"RotateCw","done":"Pot rotated"},
  review: {"name":"Follow up","icon":"HeartPulse","done":"Reviewed"},
};
export const TASK_ORDER: Task[] = ['soil', 'turn', 'leaves', 'review'];
export const SYMPTOMS: [string, string, IconName][] = [
  ["yellow","Yellow leaves","Leaf"],
  ["droop","Wilting or drooping","Sprout"],
  ["edges","Brown tips or edges","Flame"],
  ["pest","Bugs or webbing","Bug"],
  ["spot","Spots on leaves","ScanSearch"],
  ["slow","Slow growth","TrendingUp"],
];
export const GUIDANCE: Record<string, [string, string]> = {
  yellow: ["Check the pattern","A single old leaf can yellow naturally. Several yellow leaves at once warrant a closer look. Check drainage, changes in light and the undersides of leaves."],
  droop: ["Check roots and moisture","Wilting can happen when roots are too dry or too wet. If the plant sits in intense midday sun, check again in the cooler evening."],
  edges: ["Look for stress at the edges","Dry air, irregular moisture, intense sun and a buildup of salts can all cause brown tips. Keep the plant away from hot or cold air vents."],
  pest: ["Look for insects on new growth","Examine new shoots and leaf undersides in bright light. Separate affected plants while you identify any pests."],
  spot: ["Check whether spots spread","Compare older leaves with new growth. Keep the foliage dry, improve airflow and separate the plant if the marks spread."],
  slow: ["Check light and season","Reduced growth can be seasonal. Check whether a new shade source is blocking light. Look for tightly circling roots before deciding to repot."],
};
export const PESTS: Record<string, string> = {
  none: "Check for changes in the next few days. A dated photo makes it easier to notice new damage.",
  web: "Fine webbing and pale speckles can point to mites. Keep this plant separate and gently rinse affected leaves if they tolerate washing.",
  cotton: "White cottony clusters may be mealybugs. Isolate the plant and gently wipe off visible clusters with a damp cotton swab.",
  sticky: "Sticky leaves can be a sign of sap-feeding insects. Inspect stems and leaf undersides. Separate the plant and gently remove visible insects.",
};
export const TIPS = [
  ["Feel the soil first","Before watering, check the soil a little below the surface. It may still be damp underneath."],
  ["Let the pot drain","After watering, allow the pot to drain fully. Empty the saucer so the roots never sit in pooled water."],
  ["Learn the pot’s weight","Lift a small pot after watering and again once the soil dries. The change in weight is a handy moisture clue."],
  ["Watch the seasons","When light and growth slow down, pots often dry more slowly. Check the soil again before you water."],
];
export const SOURCES = [
  ["Watering houseplants","University of Minnesota Extension","https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/watering-houseplants"],
  ["Lighting for indoor plants","University of Minnesota Extension","https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/lighting-for-indoor-plants"],
  ["Diagnose indoor plant problems","University of Maryland Extension","https://www.extension.umd.edu/resource/diagnose-indoor-plant-problems"],
  ["Managing indoor plant insects","University of Minnesota Extension","https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/insects-on-indoor-plants"],
];
export const TOPICS = ["Indoor plants","On the balcony","Plant help","Progress photos","Tips & tricks"];
export const TOPIC_ICONS: IconName[] = ['House', 'Sun', 'HeartPulse', 'Images', 'Lightbulb'];

export const SCENARIOS: [string, string[], string, number][] = [
  ["Your peace lily is drooping. What do you check first?",["Soil moisture","The colour of its pot","The price of plant food"],"Both wet and dry soil can accompany drooping.",6],
  ["Aloe soil looks dry at the surface. What’s the next check?",["Check deeper in the pot","Water immediately","Move it to a dark room"],"The top can dry while the mix underneath is still damp.",5],
  ["Your money plant is leaning towards the light. What could help?",["A gentle pot rotation","Extra fertiliser","Daily watering"],"Turning the pot can help even out light exposure.",1],
  ["The saucer is still full after watering. What next?",["Empty the saucer","Leave it full for days","Cover the drainage hole"],"Allow excess water to drain away.",12],
  ["There are tiny white clusters under a leaf. What’s a sensible first step?",["Separate it and inspect closely","Mist every plant","Apply fertiliser"],"Identify any pests before choosing a treatment.",3],
  ["A flatmate already watered the tulsi today. What should you do?",["Log it and check the soil later","Water again on schedule","Delete its care history"],"A shared care log can prevent duplicate watering.",0],
  ["It rained outside your covered balcony. What happened to the pot?",["Check whether rain reached it","Assume it is soaked","Assume it is dry"],"The roof and wind affect where rain reaches.",4],
  ["A new shoot has appeared. How can you track it?",["Take a dated photo","Change its pot every week","Water twice as often"],"A dated photo gives you a point of comparison.",10],
];
export const MYTHS: [string, boolean, string, number][] = [
  ["Yellow leaves always mean a plant needs more water.",false,"Look at the soil, light and which leaves are affected.",1],
  ["Some plants need more time between soil checks than others.",true,"Different plants and spaces dry at different rates.",5],
  ["A fixed weekly watering day works for every pot.",false,"A reminder is a good time to check moisture.",12],
  ["A snake plant can tolerate lower light.",true,"It can tolerate lower light, though growth may be slower.",2],
  ["Two plants of the same kind can have different watering needs.",true,"Room conditions and the potting mix both matter.",3],
  ["A pot in a window always receives direct sunlight.",false,"Shading and window direction affect light.",6],
  ["A plant can wilt while its soil is wet.",true,"Check the pot before adding more water.",6],
  ["Turning a pot can help balance uneven growth.",true,"This can help when the light comes mainly from one side.",1],
  ["A sunny balcony and a dark bedroom give a plant the same light.",false,"Look at light in the specific space where each plant lives.",0],
];
