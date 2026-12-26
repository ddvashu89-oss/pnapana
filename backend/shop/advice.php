<?php
namespace Shop;

// Only non-treatment categories can be attached to a care answer.
const ADVICE_CATEGORIES = ['watering','meters','irrigation','planters','soil','tools','supports','gloves','accessories'];

function advicePrompt(): string {
    return "\n\nGive care guidance first. Do not suggest buying anything unless a tool or supply would directly help with the question. Do not invent products, listings, prices, availability or treatment claims. End your answer with a single separate machine-readable line SUPPLY=none or SUPPLY=<category>. Use only these category keys: ".implode(', ', ADVICE_CATEGORIES).". Choose none for diagnosis, uncertain needs, or when supplies would not help.";
}

function adviceResult(string $answer): array {
    $category = null;
    if (preg_match('/^SUPPLY=([^\r\n]*)\s*$/im', $answer, $match)) {
        $value = strtolower(trim($match[1]));
        if (in_array($value, ADVICE_CATEGORIES, true)) $category = $value;
        $answer = trim(preg_replace('/^SUPPLY=.*$/im', '', $answer));
    }
    return ['answer'=>$answer, 'category'=>$category];
}
