# Pnapana homepage design contract

Surface: public `/` marketing page. Help new plant owners understand what Pnapana does and start their garden. Primary action: signup, or dashboard for an existing signed-in user.

Direction: warm botanical editorial; cream, forest green and terracotta, existing Karla plus bundled Fraunces for display text. Memorable idea: a real Monstera portrait paired with an interactive explanation of the three inputs behind care (species, growing spot, local weather).

Hierarchy: precise plant-care promise and CTA; scan/setup/care workflow; interactive care explanation; supporting tools; product mission; FAQ; final CTA. Reuse MarketingNav, footer, routes, local assets and language context. Avoid fabricated usage numbers, reviews, accuracy claims or live-weather previews.

Reference observations: current homepage is brief and misses weather/scanning; the app already uses cream/green/terracotta tokens, local plant images, lucide icons and a three-photo scanner. Existing saved-care and shared-location flows inform the explanation. Premium AI assistance must be labeled. Static sample must be labeled as an example, not the visitor's care plan.

Target viewports: 390x844 and 1440x900; also inspect 768px tablet and long Hindi copy. No horizontal overflow, overlapping text or inaccessible hidden menu links. Primary action, language toggle and FAQ must work with keyboard; visible focus, reduced motion and minimum 44px action targets.

States: homepage requires no plant/weather requests, permission prompts or loading overlays. Its example has complete predefined educational content. Success: toggling example changes explanation; FAQ expands; language changes; CTAs resolve to supported routes. Loading/empty/error/partial/permission are not applicable to the static product narrative; do not simulate actual app responses. Existing global maintenance/auth routing is retained.
