<?php
namespace Shop;

/**
 * Payment provider registry.
 *
 * Only the sandbox "mock" UPI adapter exists. It is enabled by SHOP_MOCK_UPI=1 in a
 * test, development or staging environment, issues simulated results only, and marks
 * every order as a test order that never touches stock, coupons or revenue reports.
 *
 * To add a real gateway (Razorpay, Cashfree or another authorised provider):
 *  1. Add an entry below with 'test' => false, reading its key ID and secret from the
 *     server environment (never from the frontend or the repository).
 *  2. Create the provider order server-side for the quoted total in checkout().
 *  3. Accept payment only from a signature-verified webhook or server-side status
 *     check, matching provider order ID, amount and currency, before transition('paid').
 *  4. Reconcile daily against the provider settlement report.
 * Real payments stay disabled until the owner explicitly approves and configures them.
 */
const TEST_UPI_ID = 'pnapana.test@sandbox.invalid';

function paymentProvider(): array {
    $name = getenv('SHOP_PAYMENT_PROVIDER') ?: 'mock';
    if ($name === 'mock') {
        check(mockEnabled(), 'Test UPI is disabled.', 403);
        return ['name'=>'mock', 'test'=>true, 'upi'=>TEST_UPI_ID];
    }
    // No live adapter is installed. Refuse rather than accept unverified payments.
    throw new \DomainException('Payments are not configured.', 503);
}
