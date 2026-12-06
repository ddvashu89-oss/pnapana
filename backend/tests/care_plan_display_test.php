<?php
require_once __DIR__ . '/../plant_care_plan_helper.php';
function verify($condition, $label) { if (!$condition) { fwrite(STDERR,"FAIL: $label\n"); exit(1); } echo "PASS: $label\n"; }
$plan = pnapana_generate_care_plan('Monstera deliciosa', ['placement'=>'indoor'], null);
verify(pnapana_valid_care_plan($plan), 'complete Monstera plan generated without AI dependency');
$row=['id'=>123,'species'=>'Monstera deliciosa','care_plan'=>json_encode($plan),'light_requirement'=>'Old direct sun advice','water_requirement'=>'Old daily watering advice','water_freq'=>14,'setup_data'=>json_encode(['soil_check_days'=>3])];
$view=pnapana_plant_care_view($row);
verify($view['care_plan_complete'], 'saved JSON plan stays complete');
verify($view['water_requirement']===$plan['water']['instructions'], 'summary uses exact saved watering advice');
verify($view['light_requirement']===$plan['light']['detail'], 'summary uses exact saved light advice');
verify($view['water_freq']===3, 'user soil reminder preserved separately from species baseline');
verify(json_decode($view['care_plan'],true)===$plan, 'full plan preserved without regeneration');
$changed=pnapana_plant_care_view(array_merge($row,['species'=>'Aloe vera']));
verify(!$changed['care_plan_complete'] && $changed['care_plan']===null && $changed['water_requirement']===null, 'wrong species advice withheld');
verify(!pnapana_plant_care_view(array_merge($row,['care_plan'=>'{broken']))['care_plan_complete'], 'malformed historical plan marked incomplete');
verify(!pnapana_plant_care_view(array_merge($row,['care_plan'=>null]))['care_plan_complete'], 'missing historical plan marked incomplete');
