<?php
require_once __DIR__ . '/../gemini_identify_helper.php';
function verify($ok, $label) { if (!$ok) { fwrite(STDERR, "FAIL: $label\n"); exit(1); } echo "PASS: $label\n"; }
function fake($data, $error = null) {
    return function () use ($data, $error) { return ['data' => $data, 'http_status' => 200, 'error_code' => $error, 'duration_ms' => 5]; };
}

$r = pnapana_gemini_identify(['x'], 'key', fake(['is_plant' => true, 'species' => 'Monstera deliciosa', 'common_name' => 'Swiss cheese plant', 'confidence' => 0.9,
    'alternatives' => [['species' => 'monstera deliciosa'], ['species' => 'Monstera adansonii', 'confidence' => 40], ['species' => ''], 'junk', ['species' => 'Alocasia'], ['species' => 'Philodendron']]]));
verify(array_column($r['candidates'], 'species') === ['Monstera deliciosa', 'Monstera adansonii', 'Alocasia'], 'three unique named candidates');
verify($r['candidates'][1]['probability'] === 0.4 && $r['candidates'][1]['common_name'] === 'Monstera adansonii', 'percent score and missing common name are normalised');
verify(count(array_unique(array_column($r['candidates'], 'source'))) === 1 && $r['candidates'][0]['source'] === 'gemini', 'candidates are labelled as Gemini');
$r = pnapana_gemini_identify(['x'], 'key', fake(['is_plant' => false, 'species' => 'Sofa']));
verify($r['is_plant'] === false && $r['candidates'] === [], 'not a plant returns no candidates');
$r = pnapana_gemini_identify(['x'], 'key', fake(null, 'rate_limited'));
verify($r['is_plant'] === null && $r['candidates'] === [] && $r['error_code'] === 'rate_limited', 'provider failure is reported');
$r = pnapana_gemini_identify(['x'], 'key', fake(['is_plant' => true, 'species' => '  ']));
verify($r['candidates'] === [] && $r['error_code'] === 'invalid_response', 'nameless answer is rejected');
$r = pnapana_gemini_identify(['x'], '', fake(['species' => 'Aloe']));
verify($r['configured'] === false && $r['candidates'] === [], 'no key means no backup');
