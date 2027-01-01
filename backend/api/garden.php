<?php
// My Garden, Community and Pnapana Grove. GET reads, POST {action, ...} changes one thing.
require_once __DIR__ . '/../cors.php';
pnapana_cors('GET, POST, OPTIONS');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../rate_limiter.php';
require_once __DIR__ . '/../account_helper.php';
require_once __DIR__ . '/../garden_helper.php';
require_once __DIR__ . '/../scratch_cards_helper.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/feature_upload.php';

class GardenError extends RuntimeException {}

$user = authenticate($pdo);
$uid = (int)$user['id'];

function q(string $sql, array $params = []): PDOStatement {
    global $pdo;
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}
function text($value, int $max, string $label = '', bool $required = false): string {
    $value = is_scalar($value) ? trim((string)$value) : '';
    if ($required && $value === '') throw new GardenError('Fill in all required fields.');
    if (mb_strlen($value) > $max) throw new GardenError(($label ?: 'This text') . " must be under $max characters.");
    return $value;
}
function choice($value, array $allowed, string $fallback): string {
    return in_array($value, $allowed, true) ? $value : $fallback;
}
function day($value, string $label, ?string $min = null, ?string $max = null): string {
    $value = is_string($value) ? $value : '';
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value || ($min && $value < $min) || ($max && $value > $max)) throw new GardenError("Choose a valid date for $label.");
    return $value;
}
function photo($value): ?string {
    if (!is_string($value) || $value === '') return null;
    $url = pnapana_save_feature_data_url($value);
    if (!$url) throw new GardenError('This photo could not be read. Try a JPG or PNG under 6 MB.');
    return $url;
}
function plant_of($id): array {
    global $uid;
    $row = q('SELECT * FROM plants WHERE id = ? AND user_id = ?', [(int)$id, $uid])->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new GardenError('This plant is no longer in your garden.');
    return $row;
}
function post_of($id): array {
    $row = q('SELECT * FROM community_posts WHERE id = ?', [(int)$id])->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new GardenError('This post is no longer available.');
    return $row;
}
function members(): array {
    global $uid, $user;
    return array_merge([['id' => '0', 'name' => $user['name']]], array_map(static function ($m) {
        return ['id' => (string)$m['id'], 'name' => $m['name']];
    }, q('SELECT id, name FROM garden_members WHERE user_id = ? ORDER BY id', [$uid])->fetchAll(PDO::FETCH_ASSOC)));
}
function carer(array $profile): string {
    global $user;
    foreach (members() as $m) if ($m['id'] === (string)$profile['active_member_id']) return $m['name'];
    return $user['name'];
}
/** Only a name from the household can be stored against a care record. */
function member_name($value, string $fallback): string {
    foreach (members() as $m) if ($m['name'] === $value) return $m['name'];
    return $fallback;
}
function log_care(int $plantId, string $type, string $title, string $by, array $x = []): int {
    global $pdo, $uid;
    q('INSERT INTO care_events (user_id, plant_id, event_type, happened_on, task, outcome, title, note, by_name, photo_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$uid, $plantId, $type, $x['day'] ?? pnapana_garden_day(), $x['task'] ?? null, $x['outcome'] ?? null, $title, ($x['note'] ?? '') ?: null, $by, $x['photo'] ?? null]);
    return (int)$pdo->lastInsertId();
}
/** Applies one check result to a plant and returns the id of the history row. */
function record_check(array $plant, string $task, string $outcome, string $by): int {
    global $pdo;
    $titles = ['damp' => 'Soil still damp', 'dry' => 'Dry soil recorded', 'water' => 'Watered', 'unsure' => 'Moisture unclear', 'better' => 'Improving', 'same' => 'No change', 'worse' => 'Getting worse'];
    $done = ['soil' => 'Soil checked', 'leaves' => 'Leaves checked', 'turn' => 'Pot rotated', 'review' => 'Reviewed'];
    $id = (int)$plant['id'];
    $days = max(1, (int)$plant['water_freq']);
    $wait = pnapana_garden_interval($days, (int)$plant['catalog_id'], $task, $outcome);
    if ($outcome === 'damp') {
        $last = q("SELECT outcome FROM care_events WHERE plant_id = ? AND task = 'soil' ORDER BY COALESCE(happened_on, DATE(created_at)) DESC, id DESC LIMIT 1", [$id])->fetchColumn();
        if ($last === 'damp') $wait = min($days + 1, $wait + 1);
    }
    $note = $task === 'review' ? (string)$plant['open_issue'] : '';
    if ($outcome === 'better') {
        pnapana_garden_set_date($pdo, $id, 'review', null);
        q('UPDATE plants SET open_issue = NULL WHERE id = ?', [$id]);
    } else pnapana_garden_set_date($pdo, $id, $task, pnapana_garden_day($wait));
    if ($outcome === 'water') q('UPDATE plants SET last_watered = ? WHERE id = ?', [date('Y-m-d H:i:s'), $id]);
    return log_care($id, $outcome === 'water' ? 'water' : $task, $titles[$outcome] ?? $done[$task], $by, ['task' => $task, 'outcome' => $outcome, 'note' => $note]);
}
/** What a plant looked like before a change, so Undo can put it back. */
function snapshot(array $ids): array {
    $out = [];
    foreach ($ids as $id) {
        $p = plant_of($id);
        $out[(int)$id] = [
            'row' => array_intersect_key($p, array_flip(['name', 'species', 'image_url', 'catalog_id', 'space_id', 'care_notes', 'assigned_to', 'open_issue', 'water_freq', 'purchased_on', 'last_watered'])),
            'dates' => q('SELECT task, next_on FROM plant_schedules WHERE plant_id = ?', [$id])->fetchAll(PDO::FETCH_KEY_PAIR),
        ];
    }
    return $out;
}
function keep_undo(array $undo): string {
    global $uid;
    $undo += ['token' => bin2hex(random_bytes(8)), 'at' => time()];
    q('UPDATE garden_profiles SET last_undo = ? WHERE user_id = ?', [json_encode($undo), $uid]);
    return $undo['token'];
}
function delete_plant(int $id): void {
    global $uid;
    plant_of($id);
    $photos = q('SELECT image_url FROM plant_journal_entries WHERE plant_id = ? AND user_id = ? UNION SELECT photo_url FROM care_events WHERE plant_id = ? AND user_id = ? UNION SELECT image_url FROM plants WHERE id = ? AND user_id = ?', [$id, $uid, $id, $uid, $id, $uid])->fetchAll(PDO::FETCH_COLUMN);
    // Watering days still count towards the streak, so the events lose their plant rather than being deleted.
    q('UPDATE care_events SET plant_id = NULL, note = NULL, photo_url = NULL WHERE plant_id = ? AND user_id = ?', [$id, $uid]);
    q('DELETE FROM plants WHERE id = ? AND user_id = ?', [$id, $uid]);
    foreach ($photos as $url) {
        // A photo shared to the community stays with its post.
        if ($url && !q('SELECT 1 FROM community_posts WHERE image_url = ? LIMIT 1', [$url])->fetchColumn()) pnapana_delete_feature_upload($url);
    }
}

function garden_state(bool $withPhotos): array {
    global $pdo, $uid, $user;
    pnapana_garden_prepare($pdo, $uid);
    $profile = q('SELECT * FROM garden_profiles WHERE user_id = ?', [$uid])->fetch(PDO::FETCH_ASSOC);
    $events = [];
    $rows = q("SELECT id, plant_id, event_type, details, title, note, task, outcome, by_name, photo_url, COALESCE(happened_on, DATE(created_at)) AS day
        FROM care_events WHERE user_id = ? AND plant_id IS NOT NULL AND event_type NOT IN ('ai_scan', 'community_post', 'moisture')
        ORDER BY day DESC, id DESC LIMIT 1500", [$uid])->fetchAll(PDO::FETCH_ASSOC);
    $names = ['water' => 'Watered', 'fertilize' => 'Fertilised', 'add_plant' => 'Added to My Garden', 'soil_check' => 'Soil checked'];
    $kinds = ['fertilize' => 'feed', 'add_plant' => 'plant', 'soil_check' => 'soil'];
    foreach ($rows as $e) {
        $pid = (int)$e['plant_id'];
        if (count($events[$pid] ?? []) >= 40) continue;
        $type = $kinds[$e['event_type']] ?? $e['event_type'];
        $events[$pid][] = ['id' => (string)$e['id'], 'day' => $e['day'], 'type' => $type, 'text' => $e['title'] ?: ($names[$e['event_type']] ?? ucfirst(str_replace('_', ' ', $e['event_type']))),
            'note' => $e['note'] ?? '', 'by' => $e['by_name'] ?: $user['name'], 'photo' => $e['photo_url'] ?? '', 'outcome' => $e['outcome'] ?? '',
            'task' => $e['task'] ?? ($type === 'water' || $type === 'soil' ? 'soil' : '')];
    }
    $dates = [];
    foreach (q('SELECT c.* FROM plant_schedules c JOIN plants p ON p.id = c.plant_id WHERE p.user_id = ?', [$uid])->fetchAll(PDO::FETCH_ASSOC) as $c) $dates[(int)$c['plant_id']][$c['task']] = $c['next_on'];
    $plants = [];
    foreach (q('SELECT id, name, species, catalog_id, space_id, image_url, water_freq, purchased_on, is_favorite, care_notes, assigned_to, open_issue, created_at FROM plants WHERE user_id = ? ORDER BY id DESC', [$uid])->fetchAll(PDO::FETCH_ASSOC) as $p) {
        $id = (int)$p['id'];
        $photo = (string)$p['image_url'];
        if (strpos($photo, 'images.unsplash.com/photo-1485955900006') !== false) $photo = '';
        // Inline photos can be megabytes, so a change answers with "=" and the page keeps the one it has.
        if (!$withPhotos && strncmp($photo, 'data:', 5) === 0) $photo = '=';
        $plants[] = ['id' => (string)$id, 'name' => $p['name'], 'species' => $p['species'], 'kind' => (int)$p['catalog_id'], 'space' => (string)$p['space_id'],
            'added' => $p['purchased_on'] ?: substr($p['created_at'], 0, 10), 'days' => max(1, (int)$p['water_freq']), 'schedule' => (object)($dates[$id] ?? []),
            'log' => $events[$id] ?? [], 'issue' => $p['open_issue'] ?? '', 'photo' => $photo, 'notes' => $p['care_notes'] ?? '', 'assigned' => $p['assigned_to'] ?? '', 'fav' => (bool)$p['is_favorite']];
    }
    $trip = q('SELECT * FROM vacation_modes WHERE user_id = ? AND enabled = 1', [$uid])->fetch(PDO::FETCH_ASSOC);
    [$streak, $last] = pnapana_garden_streak(pnapana_garden_active_days($pdo, $uid));
    return [
        'today' => pnapana_garden_day(),
        'plants' => $plants,
        'spaces' => array_map(static function ($s) {
            return ['id' => (string)$s['id'], 'name' => $s['name'], 'light' => $s['light'], 'hours' => $s['sun_hours'], 'direction' => $s['direction'], 'outside' => $s['exposure'], 'air' => $s['airflow']];
        }, q('SELECT * FROM garden_spaces WHERE user_id = ? ORDER BY id', [$uid])->fetchAll(PDO::FETCH_ASSOC)),
        'family' => members(),
        'who' => (string)$profile['active_member_id'],
        'time' => $profile['reminder_time'], 'remind' => (bool)$profile['reminder_alerts'],
        'trip' => $trip ? ['start' => $trip['starts_on'], 'end' => $trip['ends_on'], 'caretaker' => $trip['caretaker'] ?: 'Caretaker', 'notes' => $trip['instructions'] ?? ''] : null,
        'journal' => array_map(static function ($j) use ($user) {
            return ['id' => (string)$j['id'], 'pid' => (string)$j['plant_id'], 'kind' => (int)$j['catalog_id'], 'photo' => $j['image_url'] ?? '', 'day' => substr($j['created_at'], 0, 10),
                'note' => $j['notes'] ?: $j['title'], 'by' => $j['by_name'] ?: $user['name']];
        }, q('SELECT j.*, p.catalog_id FROM plant_journal_entries j JOIN plants p ON p.id = j.plant_id WHERE j.user_id = ? ORDER BY j.created_at DESC, j.id DESC LIMIT 200', [$uid])->fetchAll(PDO::FETCH_ASSOC)),
        'favorites' => array_map('intval', q('SELECT catalog_id FROM garden_favorites WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)),
        'points' => (int)q('SELECT coins FROM users WHERE id = ?', [$uid])->fetchColumn(),
        'streak' => $streak, 'lastDay' => $last,
        'rewards' => array_map(static function ($r) { return ['day' => $r['earned_on'], 'code' => $r['code'], 'pts' => (int)$r['points']]; },
            q('SELECT earned_on, code, points FROM garden_rewards WHERE user_id = ? ORDER BY earned_on DESC, id DESC LIMIT 400', [$uid])->fetchAll(PDO::FETCH_ASSOC)),
        'posted' => (bool)q('SELECT 1 FROM community_posts WHERE user_id = ? LIMIT 1', [$uid])->fetchColumn(),
        'grove' => ['stamps' => array_map('intval', q('SELECT catalog_id FROM garden_stamps WHERE user_id = ? ORDER BY earned_on DESC', [$uid])->fetchAll(PDO::FETCH_COLUMN)),
            'unlocked' => explode(',', $profile['unlocked_themes']), 'theme' => $profile['theme'],
            'scores' => (object)array_filter(['pairs' => (int)$profile['best_pairs'], 'tiles' => (int)$profile['best_tiles']]), 'league' => (bool)$profile['show_in_league']],
    ];
}
function community_state(): array {
    global $uid, $user;
    $admin = !empty($user['is_admin']);
    $posts = q('SELECT p.id, p.user_id, p.topic, p.title, p.caption, p.image_url, p.likes_count, UNIX_TIMESTAMP(p.created_at) AS at, u.name,
            (SELECT COUNT(*) FROM post_likes d WHERE d.post_id = p.id AND d.downvoted = 1) AS downs,
            (SELECT IF(m.active = 1, 1, IF(m.downvoted = 1, -1, 0)) FROM post_likes m WHERE m.post_id = p.id AND m.user_id = ?) AS mine
        FROM community_posts p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC, p.id DESC LIMIT 100', [$uid])->fetchAll(PDO::FETCH_ASSOC);
    $replies = [];
    if ($posts) {
        $ids = array_map('intval', array_column($posts, 'id'));
        foreach (q('SELECT r.id, r.post_id, r.parent_id, r.body, r.user_id, u.name FROM community_replies r JOIN users u ON u.id = r.user_id WHERE r.post_id IN (' . implode(',', $ids) . ') ORDER BY r.id LIMIT 3000')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $replies[(int)$r['post_id']][] = ['id' => (string)$r['id'], 'author' => pnapana_garden_public_name($r['name']), 'text' => $r['body'], 'parent' => $r['parent_id'] ? (string)$r['parent_id'] : '', 'mine' => $admin || (int)$r['user_id'] === $uid];
        }
    }
    return [
        'posts' => array_map(static function ($p) use ($replies, $uid) {
            // Posts written before titles existed use the first line of their caption.
            $title = (string)$p['title'];
            $body = (string)$p['caption'];
            if ($title === '') {
                $first = trim(strtok($body, "\n") ?: $body);
                $title = mb_strlen($first) > 90 ? mb_substr($first, 0, 88) . '…' : $first;
                if ($title === trim($body)) $body = '';
            }
            $mine = (int)($p['mine'] ?? 0);
            return ['id' => (string)$p['id'], 't' => (int)$p['topic'], 'author' => pnapana_garden_public_name($p['name']), 'title' => $title, 'text' => $body, 'kind' => null,
                'photo' => $p['image_url'] ?? '', 'votes' => (int)$p['likes_count'] - (int)$p['downs'] - $mine, 'vote' => $mine, 'time' => (int)$p['at'] * 1000, 'mine' => (int)$p['user_id'] === $uid, 'replies' => $replies[(int)$p['id']] ?? []];
        }, $posts),
        'joined' => array_map('intval', q('SELECT topic FROM community_topic_follows WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)),
        'saved' => array_map('strval', q('SELECT post_id FROM community_saved_posts WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)),
    ];
}
function league_state(): array {
    global $uid;
    $monday = date('Y-m-d', strtotime('monday this week'));
    $rows = q('SELECT r.user_id, u.name, SUM(r.points) AS pts FROM garden_rewards r JOIN users u ON u.id = r.user_id
        LEFT JOIN garden_profiles g ON g.user_id = r.user_id
        WHERE r.earned_on >= ? AND (COALESCE(g.show_in_league, 1) = 1 OR r.user_id = ?) GROUP BY r.user_id, u.name ORDER BY pts DESC, r.user_id LIMIT 200', [$monday, $uid])->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    $found = false;
    foreach ($rows as $i => $r) {
        $you = (int)$r['user_id'] === $uid;
        $found = $found || $you;
        if ($i < 10 || $you) $out[] = ['rank' => $i + 1, 'name' => pnapana_garden_public_name($r['name']), 'pts' => (int)$r['pts'], 'you' => $you];
    }
    if (!$found) $out[] = ['rank' => count($rows) + 1, 'name' => '', 'pts' => 0, 'you' => true];
    return $out;
}

function run_action(string $action, array $d): array {
    global $pdo, $uid, $user;
    pnapana_garden_prepare($pdo, $uid);
    $profile = q('SELECT * FROM garden_profiles WHERE user_id = ? FOR UPDATE', [$uid])->fetch(PDO::FETCH_ASSOC);
    $by = carer($profile);
    $today = pnapana_garden_day();
    $reward = static function (string $code, int $pts) use ($pdo, $uid): array {
        return ['code' => $code, 'pts' => pnapana_garden_reward($pdo, $uid, $code, $pts)];
    };

    switch ($action) {
    case 'plant_save': {
        $id = (int)($d['id'] ?? 0);
        $kind = (int)($d['kind'] ?? -1);
        if (!isset(pnapana_garden_catalog()[$kind])) throw new GardenError('Choose a plant type.');
        $name = text($d['name'] ?? '', 34, 'The name', true);
        $added = day($d['added'] ?? '', 'the plant', null, $today);
        $notes = text($d['notes'] ?? '', 480, 'Notes');
        $old = $id ? plant_of($id) : null;
        if (!$old) {
            $plan = get_active_plan($pdo, $uid);
            $max = $plan && array_key_exists('max_plants', $plan) ? $plan['max_plants'] : 5;
            if ($max !== null && (int)q('SELECT COUNT(*) FROM plants WHERE user_id = ?', [$uid])->fetchColumn() >= (int)$max) {
                throw new GardenError('Your ' . ($plan['name'] ?? 'Free') . " plan covers $max plants. Upgrade to add more.", 402);
            }
        }
        if (($d['space'] ?? '') === 'new') {
            $roomName = text($d['newRoomName'] ?? '', 32, 'The space name', true);
            if (q('SELECT 1 FROM garden_spaces WHERE user_id = ? AND name = ?', [$uid, $roomName])->fetchColumn()) throw new GardenError('Select the existing space from the list.');
            q('INSERT INTO garden_spaces (user_id, name, light) VALUES (?, ?, ?)', [$uid, $roomName, choice($d['light'] ?? '', ['sun', 'filtered', 'soft', 'any'], 'filtered')]);
            $space = (int)$pdo->lastInsertId();
        } else {
            $space = (int)($d['space'] ?? 0);
            if (!q('SELECT 1 FROM garden_spaces WHERE id = ? AND user_id = ?', [$space, $uid])->fetchColumn()) throw new GardenError('Choose where this plant lives.');
        }
        $exposure = q('SELECT exposure FROM garden_spaces WHERE id = ?', [$space])->fetchColumn();
        $placement = $exposure === 'Indoors' ? 'indoor' : 'outdoor';
        $image = photo($d['photo'] ?? '');
        $days = pnapana_garden_catalog()[$kind][0];
        $species = text($d['species'] ?? '', 120) ?: 'Plant';
        if ($old) {
            $undo = ['plants' => snapshot([$id]), 'events' => [], 'reward' => null];
            $changed = (int)$old['catalog_id'] !== $kind;
            $moved = (int)$old['space_id'] !== $space;
            q('UPDATE plants SET name = ?, catalog_id = ?, space_id = ?, placement = ?, purchased_on = ?, care_notes = ?, image_url = COALESCE(?, image_url) WHERE id = ?',
                [$name, $kind, $space, $placement, $added, $notes ?: null, $image, $id]);
            if ($changed) q('UPDATE plants SET species = ?, water_freq = ? WHERE id = ?', [$species, $days, $id]);
            if ($changed || $moved) {
                pnapana_garden_set_date($pdo, $id, 'soil', $today);
                $undo['events'][] = log_care($id, 'plant', 'Care plan updated', $by, ['note' => (string)q('SELECT name FROM garden_spaces WHERE id = ?', [$space])->fetchColumn()]);
            }
            return ['undo' => keep_undo($undo), 'id' => (string)$id];
        }
        $watered = ($d['watered'] ?? '') !== '' ? day($d['watered'], 'the last watering', null, $today) : null;
        q('INSERT INTO plants (user_id, name, species, catalog_id, space_id, placement, image_url, water_freq, purchased_on, care_notes, last_watered, setup_completed, setup_completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)',
            [$uid, $name, $species, $kind, $space, $placement, $image, $days, $added, $notes ?: null, $watered ? $watered . ' 09:00:00' : null, date('Y-m-d H:i:s')]);
        $id = (int)$pdo->lastInsertId();
        pnapana_garden_set_date($pdo, $id, 'soil', $watered ? pnapana_garden_day($days, $watered) : $today);
        pnapana_garden_set_date($pdo, $id, 'leaves', pnapana_garden_day(7));
        log_care($id, 'plant', 'Added to My Garden', $by, ['day' => $added]);
        if ($watered) log_care($id, 'water', 'Watered', $by, ['day' => $watered]);
        return ['undo' => keep_undo(['added' => $id, 'plants' => [], 'events' => [], 'reward' => $reward('plant', 10)]), 'id' => (string)$id, 'scratch' => 'add_plant'];
    }
    case 'plant_remove':
        delete_plant((int)($d['id'] ?? 0));
        return [];
    case 'fav':
        $p = plant_of($d['id'] ?? 0);
        q('UPDATE plants SET is_favorite = 1 - is_favorite WHERE id = ?', [$p['id']]);
        return [];
    case 'plan': {
        $p = plant_of($d['id'] ?? 0);
        $days = filter_var($d['days'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 90]]);
        if ($days === false) throw new GardenError('Choose between 1 and 90 days.');
        $assigned = member_name($d['assigned'] ?? '', '');
        q('UPDATE plants SET water_freq = ?, assigned_to = ? WHERE id = ?', [$days, $assigned ?: null, $p['id']]);
        foreach (GARDEN_TASKS as $task) {
            if ($task === 'review' && !$p['open_issue']) continue;
            $next = (string)($d[$task] ?? '');
            if ($next === '' && in_array($task, ['soil', 'review'], true)) throw new GardenError('Fill in all required fields.');
            pnapana_garden_set_date($pdo, (int)$p['id'], $task, $next === '' ? null : day($next, 'the next check', $today));
        }
        return [];
    }
    case 'complete': case 'bulk': case 'snooze': {
        $ids = array_slice(array_unique(array_map('intval', (array)($d['ids'] ?? [$d['id'] ?? 0]))), 0, 300);
        $task = (string)($d['task'] ?? 'soil');
        $outcome = (string)($d['outcome'] ?? '');
        $allowed = ['soil' => ['damp', 'dry', 'water', 'unsure'], 'review' => ['better', 'same', 'worse'], 'leaves' => ['yes'], 'turn' => ['yes']];
        if (!isset($allowed[$task]) || ($action !== 'snooze' && !in_array($outcome, $allowed[$task], true))) throw new GardenError('Choose a valid result.');
        $undo = ['plants' => snapshot($ids), 'events' => [], 'reward' => null];
        foreach ($ids as $id) {
            if ($action === 'snooze') pnapana_garden_set_date($pdo, $id, $task, pnapana_garden_day(1));
            else $undo['events'][] = record_check(plant_of($id), $task, $outcome, $by);
        }
        if ($action !== 'snooze') $undo['reward'] = $reward('care', 5);
        return ['undo' => keep_undo($undo)] + ($outcome === 'water' ? ['scratch' => 'water_plant'] : []);
    }
    case 'log': {
        $p = plant_of($d['id'] ?? 0);
        $id = (int)$p['id'];
        $types = ['water' => 'Watered', 'feed' => 'Fertilised', 'turn' => 'Rotated the pot', 'leaves' => 'Inspected leaves', 'repot' => 'Repotted', 'note' => 'Care note'];
        $type = (string)($d['type'] ?? '');
        if (!isset($types[$type])) throw new GardenError('Choose an activity.');
        $date = day($d['date'] ?? '', 'this activity', $p['purchased_on'] ?: substr($p['created_at'], 0, 10), $today);
        $task = $type === 'water' ? 'soil' : (in_array($type, ['turn', 'leaves'], true) ? $type : '');
        $stored = $type === 'feed' ? 'fertilize' : $type;
        $undo = ['plants' => snapshot([$id]), 'events' => [], 'reward' => null];
        $previous = q('SELECT MAX(COALESCE(happened_on, DATE(created_at))) FROM care_events WHERE plant_id = ? AND event_type = ?', [$id, $stored])->fetchColumn();
        if ($task && (!$previous || $previous <= $date)) {
            pnapana_garden_set_date($pdo, $id, $task, pnapana_garden_day(pnapana_garden_interval(max(1, (int)$p['water_freq']), (int)$p['catalog_id'], $task), $date));
            if ($type === 'water') q('UPDATE plants SET last_watered = ? WHERE id = ?', [$date === $today ? date('Y-m-d H:i:s') : $date . ' 09:00:00', $id]);
        }
        $undo['events'][] = log_care($id, $stored, $types[$type], member_name($d['member'] ?? '', $by), ['day' => $date, 'note' => text($d['note'] ?? '', 480, 'The note'), 'task' => $task && $date === $today ? $task : null]);
        if ($task && $date === $today) $undo['reward'] = $reward('care', 5);
        return ['undo' => keep_undo($undo)] + ($type === 'water' && $date === $today ? ['scratch' => 'water_plant'] : []);
    }
    case 'track': {
        $p = plant_of($d['id'] ?? 0);
        $issue = GARDEN_SYMPTOMS[$d['code'] ?? ''] ?? null;
        if (!$issue) throw new GardenError('Choose a symptom.');
        $undo = ['plants' => snapshot([$p['id']]), 'events' => [], 'reward' => null];
        q('UPDATE plants SET open_issue = ? WHERE id = ?', [$issue, $p['id']]);
        pnapana_garden_set_date($pdo, (int)$p['id'], 'review', pnapana_garden_day(3));
        $undo['events'][] = log_care((int)$p['id'], 'issue', $issue, $by, ['photo' => photo($d['photo'] ?? ''), 'note' => text($d['note'] ?? '', 700, 'The note')]);
        $undo['reward'] = $reward('care', 5);
        return ['undo' => keep_undo($undo)];
    }
    case 'undo': {
        $undo = json_decode((string)$profile['last_undo'], true);
        if (!is_array($undo) || !hash_equals((string)$undo['token'], (string)($d['token'] ?? '')) || time() - (int)$undo['at'] > 60) throw new GardenError('This change can no longer be undone.');
        if (!empty($undo['added'])) delete_plant((int)$undo['added']);
        foreach ($undo['plants'] as $id => $was) {
            plant_of($id);
            $set = implode(', ', array_map(static function ($c) { return "`$c` = ?"; }, array_keys($was['row'])));
            q("UPDATE plants SET $set WHERE id = ?", array_merge(array_values($was['row']), [$id]));
            q('DELETE FROM plant_schedules WHERE plant_id = ?', [$id]);
            foreach ($was['dates'] as $task => $next) pnapana_garden_set_date($pdo, (int)$id, $task, $next);
        }
        foreach ($undo['events'] as $event) q('DELETE FROM care_events WHERE id = ? AND user_id = ?', [$event, $uid]);
        if (!empty($undo['reward']['pts'])) {
            q('DELETE FROM garden_rewards WHERE user_id = ? AND earned_on = ? AND code = ?', [$uid, $today, $undo['reward']['code']]);
            q('UPDATE users SET coins = GREATEST(CAST(coins AS SIGNED) - ?, 0) WHERE id = ?', [(int)$undo['reward']['pts'], $uid]);
        }
        q('UPDATE garden_profiles SET last_undo = NULL WHERE user_id = ?', [$uid]);
        return [];
    }
    case 'space_save': {
        $id = (int)($d['id'] ?? 0);
        $name = text($d['name'] ?? '', 32, 'The space name', true);
        if (q('SELECT 1 FROM garden_spaces WHERE user_id = ? AND name = ? AND id <> ?', [$uid, $name, $id])->fetchColumn()) throw new GardenError('Choose a different space name.');
        $v = [$name, choice($d['light'] ?? '', ['sun', 'filtered', 'soft', 'any'], 'filtered'), choice($d['hours'] ?? '', ['Under 1 hour', '1–3 hours', '3–6 hours', '6+ hours'], 'Under 1 hour'),
            choice($d['direction'] ?? '', ['Not sure', 'North', 'East', 'South', 'West'], 'Not sure'), choice($d['outside'] ?? '', ['Indoors', 'Covered', 'Open to rain'], 'Indoors'), choice($d['air'] ?? '', ['Natural', 'Air-conditioned', 'Breezy', 'Still'], 'Natural')];
        if ($id) {
            q('UPDATE garden_spaces SET name = ?, light = ?, sun_hours = ?, direction = ?, exposure = ?, airflow = ? WHERE id = ? AND user_id = ?', array_merge($v, [$id, $uid]));
            q('UPDATE plants SET placement = ? WHERE space_id = ? AND user_id = ?', [$v[4] === 'Indoors' ? 'indoor' : 'outdoor', $id, $uid]);
        } else {
            if ((int)q('SELECT COUNT(*) FROM garden_spaces WHERE user_id = ?', [$uid])->fetchColumn() >= 40) throw new GardenError('You can keep up to 40 spaces.');
            q('INSERT INTO garden_spaces (name, light, sun_hours, direction, exposure, airflow, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)', array_merge($v, [$uid]));
        }
        return [];
    }
    case 'space_remove':
        if ((int)q('SELECT COUNT(*) FROM garden_spaces WHERE user_id = ?', [$uid])->fetchColumn() <= 1) throw new GardenError('Keep at least one space.');
        if (q('SELECT 1 FROM plants WHERE space_id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid])->fetchColumn()) throw new GardenError('Move the plants out of this space first.');
        q('DELETE FROM garden_spaces WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid]);
        return [];
    case 'member_add': {
        $name = text($d['name'] ?? '', 28, 'The name', true);
        $all = members();
        if (in_array(mb_strtolower($name), array_map('mb_strtolower', array_column($all, 'name')), true)) throw new GardenError('This name is already in your household.');
        if (count($all) >= 20) throw new GardenError('You can keep up to 20 people.');
        q('INSERT INTO garden_members (user_id, name) VALUES (?, ?)', [$uid, $name]);
        return [];
    }
    case 'member_remove': {
        $name = q('SELECT name FROM garden_members WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid])->fetchColumn();
        q('DELETE FROM garden_members WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid]);
        q('UPDATE plants SET assigned_to = NULL WHERE user_id = ? AND assigned_to = ?', [$uid, (string)$name]);
        q('UPDATE garden_profiles SET active_member_id = 0 WHERE user_id = ? AND active_member_id = ?', [$uid, (int)($d['id'] ?? 0)]);
        return [];
    }
    case 'who':
        if (!in_array((string)($d['id'] ?? ''), array_column(members(), 'id'), true)) throw new GardenError('Choose someone from the household.');
        q('UPDATE garden_profiles SET active_member_id = ? WHERE user_id = ?', [(int)$d['id'], $uid]);
        return [];
    case 'settings': {
        $name = text($d['name'] ?? '', 28, 'Your name', true);
        $time = (string)($d['time'] ?? '');
        if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)) throw new GardenError('Choose a valid time.');
        foreach (array_slice(members(), 1) as $m) if (mb_strtolower($m['name']) === mb_strtolower($name)) throw new GardenError('This name is already in your household.');
        q('UPDATE plants SET assigned_to = ? WHERE user_id = ? AND assigned_to = ?', [$name, $uid, $user['name']]);
        q('UPDATE users SET name = ? WHERE id = ?', [$name, $uid]);
        $user['name'] = $name;
        q('UPDATE garden_profiles SET reminder_time = ?, reminder_alerts = ? WHERE user_id = ?', [$time, empty($d['remind']) ? 0 : 1, $uid]);
        return [];
    }
    case 'trip_save': {
        $start = day($d['start'] ?? '', 'leaving');
        $end = day($d['end'] ?? '', 'returning', max($start, $today), pnapana_garden_day(120, $start));
        q('INSERT INTO vacation_modes (user_id, enabled, starts_on, ends_on, instructions, caretaker) VALUES (?, 1, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE enabled = 1, starts_on = VALUES(starts_on), ends_on = VALUES(ends_on), instructions = VALUES(instructions), caretaker = VALUES(caretaker)',
            [$uid, $start, $end, text($d['notes'] ?? '', 480, 'Notes') ?: null, text($d['caretaker'] ?? '', 32, 'The name', true)]);
        return [];
    }
    case 'trip_end':
        q('UPDATE vacation_modes SET enabled = 0, starts_on = NULL, ends_on = NULL, instructions = NULL, caretaker = NULL WHERE user_id = ?', [$uid]);
        return [];
    case 'entry': {
        $p = plant_of($d['plant'] ?? 0);
        $note = text($d['note'] ?? '', 480, 'The note');
        if ($note === '' && empty($d['photo'])) throw new GardenError('Add a photo or write a note first.');
        $date = day($d['date'] ?? '', 'this entry', null, $today);
        $image = photo($d['photo'] ?? '');
        q("INSERT INTO plant_journal_entries (user_id, plant_id, entry_type, title, notes, image_url, by_name, created_at) VALUES (?, ?, 'growth', ?, ?, ?, ?, ?)",
            [$uid, $p['id'], 'Growth photo', $note ?: null, $image, $by, $date === $today ? date('Y-m-d H:i:s') : $date . ' 12:00:00']);
        $id = (string)$pdo->lastInsertId();
        log_care((int)$p['id'], 'note', 'Journal entry', $by, ['day' => $date, 'note' => $note]);
        $reward('entry', 5);
        return ['id' => $id, 'scratch' => 'journal'];
    }
    case 'entry_remove': {
        $image = q('SELECT image_url FROM plant_journal_entries WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid])->fetchColumn();
        q('DELETE FROM plant_journal_entries WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid]);
        if ($image) pnapana_delete_feature_upload((string)$image);
        return [];
    }
    case 'like': {
        $kind = (int)($d['kind'] ?? -1);
        if ($kind < 0 || $kind > 17) throw new GardenError('Choose a plant from the library.');
        if (!q('DELETE FROM garden_favorites WHERE user_id = ? AND catalog_id = ?', [$uid, $kind])->rowCount()) q('INSERT INTO garden_favorites (user_id, catalog_id) VALUES (?, ?)', [$uid, $kind]);
        return [];
    }
    case 'gift': {
        if (q("SELECT 1 FROM garden_rewards WHERE user_id = ? AND earned_on = ? AND code = 'grove_box'", [$uid, $today])->fetchColumn()) throw new GardenError('Your next gift arrives tomorrow.');
        $stamp = pnapana_garden_give_stamp($pdo, $uid);
        return ['stamp' => $stamp, 'gain' => $reward('grove_box', $stamp === null ? 10 : 5)['pts']];
    }
    case 'game': {
        $game = (string)($d['game'] ?? '');
        if (!in_array($game, GARDEN_GAMES, true)) throw new GardenError('Choose a game.');
        $moves = max(0, min(9999, (int)($d['moves'] ?? 0)));
        if (($game === 'pairs' && $moves >= 6) || ($game === 'tiles' && $moves >= 1)) {
            $col = $game === 'pairs' ? 'best_pairs' : 'best_tiles';
            q("UPDATE garden_profiles SET $col = LEAST(COALESCE($col, 9999), ?) WHERE user_id = ?", [$moves, $uid]);
        }
        $gain = $reward('grove_' . $game, $game === pnapana_garden_today_game() ? 15 : 5)['pts'];
        return ['gain' => $gain, 'stamp' => $gain ? pnapana_garden_give_stamp($pdo, $uid, (int)($d['plant'] ?? -1)) : null];
    }
    case 'theme': {
        $theme = (string)($d['theme'] ?? '');
        if (!isset(GARDEN_THEMES[$theme])) throw new GardenError('Choose a theme.');
        $open = explode(',', $profile['unlocked_themes']);
        if (!in_array($theme, $open, true)) {
            $cost = GARDEN_THEMES[$theme];
            if (!q('UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?', [$cost, $uid, $cost])->rowCount()) throw new GardenError('You need more points to unlock this theme.');
            $open[] = $theme;
        }
        q('UPDATE garden_profiles SET theme = ?, unlocked_themes = ? WHERE user_id = ?', [$theme, implode(',', $open), $uid]);
        return [];
    }
    case 'league':
        q('UPDATE garden_profiles SET show_in_league = ? WHERE user_id = ?', [empty($d['show']) ? 0 : 1, $uid]);
        return [];
    case 'post': {
        $topic = (int)($d['topic'] ?? 0);
        if ($topic < 0 || $topic > 4) throw new GardenError('Choose a topic.');
        $title = text($d['title'] ?? '', 120, 'The title', true);
        $body = text($d['body'] ?? '', 2000, 'The post');
        q('INSERT INTO community_posts (user_id, topic, title, caption, image_url, coins_earned) VALUES (?, ?, ?, ?, ?, 0)', [$uid, $topic, $title, $body, photo($d['photo'] ?? '')]);
        $id = (int)$pdo->lastInsertId();
        q('INSERT INTO post_likes (post_id, user_id, active) VALUES (?, ?, 1)', [$id, $uid]);
        $pts = $reward('post', 15)['pts'];
        q('UPDATE community_posts SET likes_count = 1, coins_earned = ? WHERE id = ?', [$pts, $id]);
        q("INSERT INTO care_events (user_id, event_type) VALUES (?, 'community_post')", [$uid]);
        return ['id' => (string)$id, 'scratch' => 'post'];
    }
    case 'post_remove': {
        $p = post_of($d['id'] ?? 0);
        if ((int)$p['user_id'] !== $uid && empty($user['is_admin'])) throw new GardenError('You can only delete your own posts.');
        q('DELETE FROM community_posts WHERE id = ?', [$p['id']]);
        $url = (string)$p['image_url'];
        if ($url !== '' && !q('SELECT 1 FROM plants WHERE image_url = ? LIMIT 1', [$url])->fetchColumn() && !q('SELECT 1 FROM plant_journal_entries WHERE image_url = ? LIMIT 1', [$url])->fetchColumn()) pnapana_delete_feature_upload($url);
        return [];
    }
    case 'reply': {
        $p = post_of($d['id'] ?? 0);
        $parent = (int)($d['parent'] ?? 0);
        if ($parent && !q('SELECT 1 FROM community_replies WHERE id = ? AND post_id = ?', [$parent, $p['id']])->fetchColumn()) $parent = 0;
        q('INSERT INTO community_replies (post_id, user_id, parent_id, body) VALUES (?, ?, ?, ?)', [$p['id'], $uid, $parent ?: null, text($d['text'] ?? '', 480, 'The reply', true)]);
        return [];
    }
    case 'reply_remove':
        if (!empty($user['is_admin'])) q('DELETE FROM community_replies WHERE id = ?', [(int)($d['id'] ?? 0)]);
        else q('DELETE FROM community_replies WHERE id = ? AND user_id = ?', [(int)($d['id'] ?? 0), $uid]);
        return [];
    case 'vote': {
        $p = post_of($d['id'] ?? 0);
        $was = q('SELECT active, downvoted FROM post_likes WHERE post_id = ? AND user_id = ?', [$p['id'], $uid])->fetch(PDO::FETCH_ASSOC);
        $now = (int)($d['vote'] ?? 0) <=> 0;
        q('INSERT INTO post_likes (post_id, user_id, active, downvoted) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE active = VALUES(active), downvoted = VALUES(downvoted)', [$p['id'], $uid, $now === 1 ? 1 : 0, $now === -1 ? 1 : 0]);
        q('UPDATE community_posts SET likes_count = GREATEST(CAST(likes_count AS SIGNED) + ?, 0) WHERE id = ?', [($now === 1 ? 1 : 0) - (int)($was['active'] ?? 0), $p['id']]);
        return [];
    }
    case 'bookmark':
        $p = post_of($d['id'] ?? 0);
        if (!q('DELETE FROM community_saved_posts WHERE user_id = ? AND post_id = ?', [$uid, $p['id']])->rowCount()) q('INSERT INTO community_saved_posts (user_id, post_id) VALUES (?, ?)', [$uid, $p['id']]);
        return [];
    case 'join': {
        $topic = (int)($d['topic'] ?? -1);
        if ($topic < 0 || $topic > 4) throw new GardenError('Choose a topic.');
        if (!q('DELETE FROM community_topic_follows WHERE user_id = ? AND topic = ?', [$uid, $topic])->rowCount()) q('INSERT INTO community_topic_follows (user_id, topic) VALUES (?, ?)', [$uid, $topic]);
        return [];
    }
    }
    throw new GardenError('This action is not available.');
}

const COMMUNITY_ACTIONS = ['post_remove', 'reply', 'reply_remove', 'vote', 'bookmark', 'join'];
try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $view = (string)($_GET['view'] ?? '');
        if ($view === 'community') $out = ['community' => community_state()];
        elseif ($view === 'league') $out = ['league' => league_state()];
        else $out = ['state' => garden_state(true)];
        echo json_encode(['status' => 'success'] + $out, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
    $data = json_decode(file_get_contents('php://input'), true) ?: [];
    $action = is_string($data['action'] ?? null) ? $data['action'] : '';
    if (in_array($action, ['post', 'reply'], true)) check_rate_limit('garden_community', 20, 3600);
    elseif (!empty($data['photo'])) check_rate_limit('garden_photo', 60, 3600);
    else check_rate_limit('garden_write', 120, 60);

    $pdo->beginTransaction();
    $result = run_action($action, $data);
    $pdo->commit();
    if (isset($result['scratch'])) { pnapana_grant_scratch_card($pdo, $uid, $result['scratch']); unset($result['scratch']); }
    $out = ['status' => 'success', 'result' => (object)$result];
    if (in_array($action, COMMUNITY_ACTIONS, true)) $out['community'] = community_state();
    else $out['state'] = garden_state(false);
    if ($action === 'post') $out['community'] = community_state();
    echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
} catch (GardenError $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    http_response_code($e->getCode() === 402 ? 402 : 422);
    echo json_encode(['status' => 'error', 'code' => $e->getCode() === 402 ? 'PLAN_LIMIT_REACHED' : 'INVALID', 'message' => $e->getMessage()]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('garden error: ' . $e->getMessage());
    // Missing table or column: the site was updated before migration 017 was run.
    $missing = $e instanceof PDOException && in_array($e->getCode(), ['42S02', '42S22'], true);
    http_response_code($missing ? 503 : 500);
    echo json_encode(['status' => 'error', 'code' => $missing ? 'MIGRATION_NEEDED' : 'SERVER', 'message' => $missing ? 'Your garden is being updated. Please try again in a few minutes.' : 'Something went wrong. Please try again.']);
}
