<?php
// Backup plant identification through Gemini, used when Kindwise cannot answer
// (no credits, rate limit, outage or missing key).
require_once __DIR__ . '/gemini_helper.php';

function pnapana_gemini_candidate($entry): ?array {
    if (!is_array($entry)) return null;
    $text = static function ($value, int $max): string {
        return is_string($value) ? trim(mb_substr(trim(strip_tags($value)), 0, $max)) : '';
    };
    $species = $text($entry['species'] ?? '', 180);
    if ($species === '') return null;
    $score = is_numeric($entry['confidence'] ?? null) ? (float)$entry['confidence'] : 0.0;
    if ($score > 1) $score /= 100;
    return [
        'species' => $species,
        'common_name' => $text($entry['common_name'] ?? '', 180) ?: $species,
        'probability' => max(0.0, min(1.0, $score)),
        'description' => $text($entry['description'] ?? '', 600),
        'image_url' => '',
        'family' => $text($entry['family'] ?? '', 120),
        'source' => 'gemini'
    ];
}

/**
 * Same candidate shape as Kindwise, at most three. is_plant is false only when
 * Gemini says so explicitly; an empty list with is_plant null means it failed.
 * $call is replaceable so tests run without a provider.
 */
function pnapana_gemini_identify(array $images, string $apiKey, ?callable $call = null): array {
    $empty = ['candidates' => [], 'is_plant' => null, 'configured' => $apiKey !== '', 'http_status' => null, 'error_code' => 'not_configured', 'duration_ms' => 0];
    if ($apiKey === '') return $empty;
    $prompt = 'These photos show one plant. Identify it. Respond with ONLY a JSON object: '
        . '{"is_plant": boolean, "species": "scientific name", "common_name": string, "confidence": number from 0 to 1, '
        . '"family": string, "description": "at most two sentences", '
        . '"alternatives": [{"species": string, "common_name": string, "confidence": number, "family": string}]}. '
        . 'Give at most two alternatives. If the photos do not show a plant, set is_plant to false. Do not guess a species you cannot see evidence for.';
    $result = ($call ?? 'gemini_vision_json_call_detailed')($images, $prompt, $apiKey);
    $out = ['candidates' => [], 'is_plant' => null, 'configured' => true,
        'http_status' => $result['http_status'] ?? null, 'error_code' => $result['error_code'] ?? null,
        'duration_ms' => (int)($result['duration_ms'] ?? 0)];
    $data = $result['data'] ?? null;
    if (!is_array($data)) return $out;
    if (($data['is_plant'] ?? null) === false) {
        $out['is_plant'] = false;
        return $out;
    }
    $seen = [];
    $alternatives = is_array($data['alternatives'] ?? null) ? $data['alternatives'] : [];
    foreach (array_merge([$data], $alternatives) as $entry) {
        $candidate = pnapana_gemini_candidate($entry);
        if ($candidate === null || isset($seen[strtolower($candidate['species'])])) continue;
        $seen[strtolower($candidate['species'])] = true;
        $out['candidates'][] = $candidate;
        if (count($out['candidates']) >= 3) break;
    }
    if ($out['candidates']) $out['is_plant'] = true;
    else $out['error_code'] = $out['error_code'] ?: 'invalid_response';
    return $out;
}
