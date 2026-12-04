<?php
// Translate only observed user input; balcony preferences do not describe indoor rooms.
function pnapana_nursery_light_context(string $space, string $light, $hours, string $exposure): string {
    $lights = ['direct' => 'direct sunlight (duration unknown)', 'bright' => 'bright indirect daylight, out of strong direct sun', 'low' => 'low indirect daylight'];
    if ($space !== 'balcony') {
        return 'daylight: ' . ($lights[$light] ?? 'unknown') . '; direct sun hours: unknown / not provided; balcony exposure: not applicable';
    }
    $range = is_numeric($hours) ? ([0 => '0–2', 2 => '0–2', 3 => '3–5', 5 => '3–5', 6 => '6+', 8 => '6+'][(int)$hours] ?? null) : null;
    return 'direct sun hours: ' . ($range === null ? 'unknown / not provided' : $range . ' hours (selected range, not an exact measurement)')
        . '; balcony exposure: ' . (in_array($exposure, ['open', 'covered'], true) ? $exposure : 'unknown')
        . '; do not infer indoor indirect-light conditions from this balcony profile';
}
