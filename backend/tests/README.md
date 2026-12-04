# Image and nursery regression checks

Run `php backend/tests/scan_and_nursery_test.php` using the application's PHP runtime (locally `/opt/lampp/bin/php`). The runtime must enable Fileinfo and GD with JPEG/PNG decoding. Raw WebP API uploads additionally require GD WebP support; web scanner and nursery uploads are normalized to JPEG by the browser. Unsupported decoders fail closed instead of forwarding unvalidated bytes to AI providers.

The checks cover genuine and truncated images, MIME mismatch, text disguised as Base64, size limits, canonical encoding, indoor lighting isolation, unknown sunlight and balcony ranges. They make no paid provider requests.

Explore renders an explicit unavailable-photo state for corrupt stored images and missing legacy assets. This does not recover lost image bytes: owners must re-upload original photos to restore them. No production records are deleted or rewritten.

References: https://www.php.net/manual/en/function.getimagesize.php and https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/error_event
