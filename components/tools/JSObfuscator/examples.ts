export const EXAMPLE_FILES = {
  'app.js': `import buildCheckout from './checkout.js';
import formatMoney from './pricing.js';

const cart = [
  { name: 'Notebook', unitPrice: 1299, quantity: 2 },
  { name: 'Pen set', unitPrice: 849, quantity: 1 },
  { name: 'Desk calendar', unitPrice: 1599, quantity: 1 },
];

function printReceipt(items, promotion) {
  const checkout = buildCheckout(items, promotion);

  function formatLineItem({ name, quantity, lineTotal }) {
    return quantity + ' × ' + name + ': ' + formatMoney(lineTotal);
  }

  const receipt = [
    ...checkout.items.map(formatLineItem),
    'Subtotal: ' + formatMoney(checkout.subtotal),
    'Discount: ' + formatMoney(checkout.discount),
    'Shipping: ' + formatMoney(checkout.shipping),
    'Total: ' + formatMoney(checkout.total),
  ];

  console.log(receipt.join('\\n'));
}

printReceipt(cart, 'WELCOME10');`,

  'checkout.js': `import { calculateDiscount, calculateShipping } from './pricing.js';

export default function buildCheckout(cart, promotion) {
  function priceLineItem(item) {
    const lineTotal = item.unitPrice * item.quantity;
    return { ...item, lineTotal };
  }

  const items = cart.map(priceLineItem);
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount = calculateDiscount(subtotal, promotion);
  const discountedSubtotal = subtotal - discount;
  const shipping = calculateShipping(discountedSubtotal);

  return {
    items,
    subtotal,
    discount,
    shipping,
    total: discountedSubtotal + shipping,
  };
}`,

  'pricing.js': `const promotionRates = new Map([
  ['WELCOME10', 0.10],
  ['WEEKEND15', 0.15],
]);

const freeShippingMinimum = 5000;
const standardShipping = 499;
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function calculateDiscount(subtotal, promotion) {
  const rate = promotionRates.get(promotion) ?? 0;
  return Math.round(subtotal * rate);
}

export function calculateShipping(subtotal) {
  return subtotal === 0 || subtotal >= freeShippingMinimum ? 0 : standardShipping;
}

export default function formatMoney(cents) {
  return currencyFormatter.format(cents / 100);
}`,
} as const;

export type ExampleFile = keyof typeof EXAMPLE_FILES;
