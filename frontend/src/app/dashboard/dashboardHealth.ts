export type CareStatus = 'checking' | 'ready' | 'unavailable';
export type HealthCategory = 'attention' | 'care' | 'clear' | 'unknown';

type PlantRecord = { id: number | string; status?: string | null; status_color?: string | null };
type Reminder = { plant_id: number | string; type?: string; title?: string; message?: string };

export function gardenHealth<T extends PlantRecord, R extends Reminder>(
  plants: T[], soilChecks: number[], reminders: R[], careStatus: CareStatus,
) {
  const soilIds = new Set(soilChecks.map(Number));
  const reminderMap = new Map<number, R>();
  if (careStatus === 'ready') {
    for (const reminder of reminders) {
      const id = Number(reminder.plant_id);
      if (!reminderMap.has(id) || reminder.type === 'disease_followup') reminderMap.set(id, reminder);
    }
  }
  const counts = { attention: 0, care: 0, clear: 0, unknown: 0 };
  const entries = plants.map(plant => {
    const status = String(plant.status || '').trim();
    const color = String(plant.status_color || '').toLowerCase().replace(/[\s-]+/g, '_');
    const waterOnly = /^(?:(?:needs?|due for|time to)\s+)?(?:water|watering)(?:\s+(?:today|now))?[.!]?$/i.test(status);
    const healthFlag = !waterOnly && (
      ['red', 'orange', 'urgent', 'danger', 'needs_attention', 'yellow'].includes(color) ||
      /(?:needs? attention|urgent|pest|disease|unhealthy|extra care|check today|check plant|check again|possible health issue)/i.test(status)
    );
    const needsSoil = waterOnly || (careStatus === 'ready' && soilIds.has(Number(plant.id)));
    const reminder = reminderMap.get(Number(plant.id));
    const needsAttention = healthFlag || reminder?.type === 'disease_followup';
    const knownStatus = color === 'green' || /^(?:thriving|healthy|happy|no visible issue|no clear issue seen in this photo)[.!]?$/i.test(status);
    const category: HealthCategory = needsAttention ? 'attention'
      : needsSoil || reminder ? 'care'
      : careStatus !== 'ready' || !knownStatus ? 'unknown' : 'clear';
    counts[category]++;
    return { plant, category, needsSoil, needsAttention, reminder };
  });
  const priority: Record<HealthCategory, number> = { attention: 0, care: 1, unknown: 2, clear: 3 };
  entries.sort((a, b) => priority[a.category] - priority[b.category]);
  return { entries, counts, total: plants.length };
}
