export const PHP_EXAMPLE_FILES = {
  'index.php': `<?php
declare(strict_types=1);

require_once __DIR__ . '/tickets.php';

$attendee = 'Ada & Grace';
$event = 'Developer Saturday';
$seats = ['general' => 2, 'student' => 1, 'workshop' => 0];

$booking = priceBooking(seats: $seats, member: true);
require __DIR__ . '/confirmation.phtml';
`,

  'tickets.php': `<?php
declare(strict_types=1);

/** Ticket prices and totals are expressed in cents. */
function priceBooking(array $seats, bool $member): array
{
    $prices = ['general' => 4000, 'student' => 2000, 'workshop' => 1500];
    $lines = [];
    $subtotal = 0;

    foreach ($prices as $ticket => $price) {
        $quantity = $seats[$ticket] ?? 0;
        if ($quantity <= 0) {
            continue;
        }

        $amount = $quantity * $price;
        $lines[] = ['ticket' => $ticket, 'quantity' => $quantity, 'amount' => $amount];
        $subtotal += $amount;
    }

    $discount = $member ? intdiv($subtotal, 10) : 0;
    return ['lines' => $lines, 'discount' => $discount, 'total' => $subtotal - $discount];
}

function formatPrice(int $cents): string
{
    return '$' . number_format($cents / 100, 2);
}

function ticketLabel(string $ticket): string
{
    $labels = ['general' => 'General admission', 'student' => 'Student pass', 'workshop' => 'Workshop'];
    return $labels[$ticket];
}
`,

  'confirmation.phtml': `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Booking confirmation</title>
</head>
<body>
    <h1><?= htmlspecialchars($event) ?></h1>
    <p>Reserved for <?= htmlspecialchars($attendee) ?></p>
    <ul>
        <?php foreach ($booking['lines'] as $line): ?>
            <li>
                <?= $line['quantity'] ?> × <?= htmlspecialchars(ticketLabel($line['ticket'])) ?>
                — <?= formatPrice($line['amount']) ?>
            </li>
        <?php endforeach; ?>
    </ul>
    <?php if ($booking['discount'] > 0): ?>
        <p>Member discount: <?= formatPrice($booking['discount']) ?></p>
    <?php endif; ?>
    <p>Total: <?= formatPrice($booking['total']) ?></p>
</body>
</html>
`,
} as const;
