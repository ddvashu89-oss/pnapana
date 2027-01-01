<?php
// Plant matching, check intervals, streaks and the daily game.
if (PHP_SAPI !== 'cli') exit;
date_default_timezone_set('Asia/Kolkata');
require __DIR__ . '/../garden_helper.php';
function same($got, $want, string $what): void {
    if ($got !== $want) throw new Exception("$what: expected " . json_encode($want) . ', got ' . json_encode($got));
}
foreach ([['Monstera deliciosa', 'Monty', 3], ['Ocimum tenuiflorum (Tulsi)', 'Dadi', 0], ['Ocimum basilicum', '', 15], ['', 'गुलाब', 9], ['Rosa chinensis', '', 9],
    ['Hibiscus rosa-sinensis', '', 4], ['Mint', '', 7], ['Rosemary', '', 16], ['Epipremnum aureum', '', 1], ['Bougainvillea', 'Bogie', 18]] as [$species, $name, $id]) {
    same(pnapana_garden_match($species, $name), $id, "match $species $name");
}
same(pnapana_garden_interval(7, 2, 'soil', 'damp'), 4, 'damp soil, dry plant');
same(pnapana_garden_interval(4, 3, 'soil', 'damp'), 2, 'damp soil, normal plant');
same(pnapana_garden_interval(4, 3, 'soil', 'water'), 4, 'watered');
same(pnapana_garden_interval(4, 3, 'soil', 'unsure'), 1, 'unsure');
same(pnapana_garden_interval(4, 3, 'turn'), 14, 'rotation');
$d = static function (int $n): string { return pnapana_garden_day($n); };
same(pnapana_garden_streak([$d(0), $d(-1), $d(-2), $d(-4)]), [3, $d(0)], 'streak today');
same(pnapana_garden_streak([$d(-1), $d(-2)]), [2, $d(-1)], 'streak yesterday');
same(pnapana_garden_streak([$d(-2)]), [0, $d(-2)], 'broken streak');
same(pnapana_garden_streak([]), [0, ''], 'no activity');
same(in_array(pnapana_garden_today_game(), GARDEN_GAMES, true), true, 'daily game');
same(pnapana_garden_public_name('Aanya Sharma'), 'Aanya S.', 'public name');
echo "PASS garden rules\n";
