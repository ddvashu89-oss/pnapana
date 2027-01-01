<?php
// My Garden and Pnapana Grove: plant catalogue matching, care dates, points.

const GARDEN_TASKS = ['soil', 'leaves', 'turn', 'review'];
const GARDEN_GAMES = ['leaf', 'pairs', 'care', 'tiles', 'myth'];
const GARDEN_THEMES = ['day' => 0, 'dusk' => 40, 'night' => 60];
const GARDEN_SYMPTOMS = [
    'yellow' => 'Yellow leaves', 'droop' => 'Wilting or drooping', 'edges' => 'Brown tips or edges',
    'pest' => 'Bugs or webbing', 'spot' => 'Spots on leaves', 'slow' => 'Slow growth',
];
const GARDEN_OTHER = 18;

/** id => [days between soil checks, moisture need, words that identify the plant]. Same ids as the site catalogue. */
function pnapana_garden_catalog(): array {
    return [
        0 => [1, 'fresh', ['tulsi', 'holy basil', 'tulasi', 'ocimum tenuiflorum', 'ocimum sanctum', 'तुलसी']],
        1 => [3, 'normal', ['money plant', 'pothos', 'epipremnum', 'मनी प्लांट']],
        2 => [7, 'dry', ['snake plant', 'sansevieria', 'dracaena trifasciata', 'स्नेक प्लांट']],
        3 => [4, 'normal', ['monstera', 'swiss cheese', 'मॉन्स्टेरा']],
        4 => [1, 'fresh', ['hibiscus', 'china rose', 'gudhal', 'गुड़हल', 'गुडहल']],
        5 => [6, 'dry', ['aloe', 'ghritkumari', 'एलोवेरा', 'घृतकुमारी']],
        6 => [2, 'fresh', ['peace lily', 'spathiphyllum', 'पीस लिली']],
        7 => [1, 'fresh', ['mentha', 'pudina', 'पुदीना', 'spearmint', 'peppermint']],
        8 => [5, 'dry', ['jade plant', 'crassula ovata', 'जेड प्लांट']],
        10 => [3, 'normal', ['spider plant', 'chlorophytum', 'स्पाइडर प्लांट']],
        11 => [7, 'dry', ['zz plant', 'zamioculcas']],
        12 => [4, 'normal', ['rubber plant', 'ficus elastica', 'रबर प्लांट']],
        13 => [2, 'normal', ['curry leaf', 'curry leaves', 'murraya koenigii', 'bergera koenigii', 'kadi patta', 'करी पत्ता', 'कड़ी पत्ता']],
        14 => [2, 'normal', ['marigold', 'tagetes', 'genda', 'गेंदा']],
        15 => [1, 'fresh', ['sweet basil', 'ocimum basilicum', 'बेसिल']],
        16 => [3, 'dryish', ['rosemary', 'rosmarinus', 'रोज़मेरी']],
        17 => [1, 'fresh', ['boston fern', 'sword fern', 'nephrolepis', 'फर्न']],
        9 => [1, 'fresh', ['gulab', 'गुलाब', 'rosa ', 'miniature rose']],
        18 => [3, 'unknown', []],
    ];
}

function pnapana_garden_match(string $species, string $name = ''): int {
    foreach ([$species, $name] as $text) {
        $text = mb_strtolower(trim($text)) . ' ';
        if (in_array(trim($text), ['rose', 'mint'], true)) return trim($text) === 'rose' ? 9 : 7;
        foreach (pnapana_garden_catalog() as $id => [, , $words]) {
            foreach ($words as $word) if (mb_strpos($text, $word) !== false) return $id;
        }
    }
    return GARDEN_OTHER;
}

function pnapana_garden_day(int $offset = 0, ?string $from = null): string {
    return date('Y-m-d', strtotime(($from ?? date('Y-m-d')) . " $offset days"));
}

function pnapana_garden_interval(int $days, int $kind, string $task, string $outcome = ''): int {
    if ($task === 'leaves') return 7;
    if ($task === 'turn') return 14;
    if ($task === 'review') return 3;
    if ($outcome === 'damp') return min($days, (pnapana_garden_catalog()[$kind][1] ?? '') === 'dry' ? 4 : 2);
    if ($outcome === 'unsure' || $outcome === 'dry') return 1;
    return $days;
}

function pnapana_garden_set_date(PDO $pdo, int $plantId, string $task, ?string $day): void {
    if ($day === null) {
        $pdo->prepare('DELETE FROM plant_schedules WHERE plant_id = ? AND task = ?')->execute([$plantId, $task]);
        return;
    }
    $pdo->prepare('INSERT INTO plant_schedules (plant_id, task, next_on) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE next_on = VALUES(next_on)')
        ->execute([$plantId, $task, $day]);
}

/** Watering from the older pages and the app also moves the next soil check. Never throws. */
function pnapana_garden_watered(PDO $pdo, int $plantId): void {
    try {
        $stmt = $pdo->prepare('SELECT water_freq FROM plants WHERE id = ?');
        $stmt->execute([$plantId]);
        pnapana_garden_set_date($pdo, $plantId, 'soil', pnapana_garden_day(max(1, (int)$stmt->fetchColumn())));
    } catch (Throwable $e) {
        error_log('Soil check date could not be updated: ' . $e->getMessage());
    }
}

/** First visit: default spaces, and a care plan for plants added before this feature. */
function pnapana_garden_prepare(PDO $pdo, int $userId): void {
    $pdo->prepare('INSERT IGNORE INTO garden_profiles (user_id) VALUES (?)')->execute([$userId]);
    $count = $pdo->prepare('SELECT COUNT(*) FROM garden_spaces WHERE user_id = ?');
    $count->execute([$userId]);
    if (!(int)$count->fetchColumn()) {
        $add = $pdo->prepare('INSERT IGNORE INTO garden_spaces (user_id, name, light, sun_hours, direction, exposure, airflow) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $add->execute([$userId, 'Living room', 'filtered', '1–3 hours', 'Not sure', 'Indoors', 'Natural']);
        $add->execute([$userId, 'Balcony', 'sun', '3–6 hours', 'Not sure', 'Covered', 'Breezy']);
        $add->execute([$userId, 'Bedroom', 'soft', 'Under 1 hour', 'Not sure', 'Indoors', 'Natural']);
    }
    $new = $pdo->prepare('SELECT p.id, p.name, p.species, p.placement, p.last_watered, p.water_freq, p.catalog_id, p.space_id FROM plants p
        WHERE p.user_id = ? AND (p.space_id IS NULL OR p.catalog_id IS NULL
          OR NOT EXISTS (SELECT 1 FROM garden_spaces s WHERE s.id = p.space_id)
          OR NOT EXISTS (SELECT 1 FROM plant_schedules c WHERE c.plant_id = p.id AND c.task = \'soil\'))');
    $new->execute([$userId]);
    $rows = $new->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) return;
    $spaces = $pdo->prepare('SELECT id, exposure FROM garden_spaces WHERE user_id = ? ORDER BY id');
    $spaces->execute([$userId]);
    $spaces = $spaces->fetchAll(PDO::FETCH_ASSOC);
    $indoor = $outdoor = (int)$spaces[0]['id'];
    foreach ($spaces as $space) if ($space['exposure'] !== 'Indoors') { $outdoor = (int)$space['id']; break; }
    foreach ($rows as $row) {
        $kind = $row['catalog_id'] === null ? pnapana_garden_match((string)$row['species'], (string)$row['name']) : (int)$row['catalog_id'];
        $pdo->prepare('UPDATE plants SET catalog_id = ?, space_id = ? WHERE id = ?')
            ->execute([$kind, $row['placement'] === 'outdoor' ? $outdoor : $indoor, $row['id']]);
        $today = pnapana_garden_day();
        $next = $row['last_watered'] ? pnapana_garden_day(max(1, (int)$row['water_freq']), substr($row['last_watered'], 0, 10)) : $today;
        $add = $pdo->prepare('INSERT IGNORE INTO plant_schedules (plant_id, task, next_on) VALUES (?, ?, ?)');
        $add->execute([$row['id'], 'soil', max($today, $next)]);
        $add->execute([$row['id'], 'leaves', pnapana_garden_day(7)]);
    }
}

/** Days with any care or game activity, newest first. */
function pnapana_garden_active_days(PDO $pdo, int $userId): array {
    try {
        $stmt = $pdo->prepare("SELECT earned_on AS d FROM garden_rewards WHERE user_id = ?
            UNION SELECT COALESCE(happened_on, DATE(created_at)) FROM care_events WHERE user_id = ? AND event_type = 'water'
            ORDER BY d DESC LIMIT 800");
        $stmt->execute([$userId, $userId]);
    } catch (PDOException $beforeMigration) {
        $stmt = $pdo->prepare("SELECT DISTINCT DATE(created_at) AS d FROM care_events WHERE user_id = ? AND event_type = 'water' ORDER BY d DESC LIMIT 800");
        $stmt->execute([$userId]);
    }
    return $stmt->fetchAll(PDO::FETCH_COLUMN);
}

/** [streak length, last active day]. Yesterday still counts as an unbroken streak. */
function pnapana_garden_streak(array $days): array {
    $today = pnapana_garden_day();
    $days = array_values(array_filter($days, static function ($d) use ($today) { return $d <= $today; }));
    if (!$days) return [0, ''];
    $set = array_flip($days);
    $last = $days[0];
    if ($last < pnapana_garden_day(-1)) return [0, $last];
    $streak = 0;
    for ($d = $last; isset($set[$d]); $d = pnapana_garden_day(-1, $d)) $streak++;
    return [$streak, $last];
}

/** Adds points once per activity per day. Returns the points added now. */
function pnapana_garden_reward(PDO $pdo, int $userId, string $code, int $points): int {
    $stmt = $pdo->prepare('INSERT IGNORE INTO garden_rewards (user_id, earned_on, code, points) VALUES (?, ?, ?, ?)');
    $stmt->execute([$userId, pnapana_garden_day(), $code, $points]);
    if (!$stmt->rowCount()) return 0;
    $pdo->prepare('UPDATE users SET coins = coins + ? WHERE id = ?')->execute([$points, $userId]);
    return $points;
}

function pnapana_garden_today_game(): string {
    $day = intdiv(strtotime(date('Y-m-d') . ' UTC'), 86400);
    $first = intdiv(strtotime('2027-01-01 UTC'), 86400);
    return GARDEN_GAMES[(($day - $first) % 5 + 5) % 5];
}

/** Stamps won in Grove plus the plants the person grows. */
function pnapana_garden_collected(PDO $pdo, int $userId): array {
    $stmt = $pdo->prepare('SELECT catalog_id FROM garden_stamps WHERE user_id = ? UNION SELECT catalog_id FROM plants WHERE user_id = ? AND catalog_id < 18');
    $stmt->execute([$userId, $userId]);
    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

function pnapana_garden_give_stamp(PDO $pdo, int $userId, int $preferred = -1): ?int {
    $missing = array_values(array_diff(range(0, 17), pnapana_garden_collected($pdo, $userId)));
    if (!$missing) return null;
    $hit = in_array($preferred, $missing, true) ? $preferred : $missing[random_int(0, count($missing) - 1)];
    $pdo->prepare('INSERT IGNORE INTO garden_stamps (user_id, catalog_id, earned_on) VALUES (?, ?, ?)')->execute([$userId, $hit, pnapana_garden_day()]);
    return $hit;
}

/** "Aanya Sharma" is shown to other people as "Aanya S." */
function pnapana_garden_public_name(string $name): string {
    $parts = preg_split('/\s+/u', trim($name)) ?: [''];
    $last = count($parts) > 1 ? ' ' . mb_strtoupper(mb_substr(end($parts), 0, 1)) . '.' : '';
    return mb_substr($parts[0], 0, 24) . $last;
}
