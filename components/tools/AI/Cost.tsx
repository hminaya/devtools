'use client';
import { useState } from 'react';
import { Amount, panel } from './shared';
const presets = [
  { name: 'GPT-4.1', input: 2, cached: 0.5, output: 8 },
  { name: 'GPT-4.1 mini', input: 0.4, cached: 0.1, output: 1.6 },
  { name: 'GPT-4.1 nano', input: 0.1, cached: 0.025, output: 0.4 },
  { name: 'Custom', input: 1, cached: 0.25, output: 4 },
];
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 8,
});
export default function Cost() {
  const [usage, setUsage] = useState([3000, 1000, 500, 10000]);
  const [rates, setRates] = useState(presets);
  return (
    <div className="space-y-5">
      <div className={panel}>
        <h2 className="font-bold">Usage per request</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {['Uncached input tokens', 'Cached input tokens', 'Output tokens', 'Requests per month'].map(
            (label, i) => (
              <Amount
                key={label}
                label={label}
                value={usage[i]!}
                set={(n) => setUsage(usage.map((v, j) => (i === j ? n : v)))}
              />
            ),
          )}
        </div>
      </div>
      <div className="flex justify-between text-sm">
        <strong>USD per million tokens</strong>
        <button className="text-blue-700" onClick={() => setRates(presets)}>
          Reset rates
        </button>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {rates.map((r, i) => {
          const cost = (r.input * usage[0]! + r.cached * usage[1]! + r.output * usage[2]!) / 1e6;
          return (
            <section className={panel} key={r.name}>
              <h2 className="font-bold">
                {i === 3 ? (
                  r.name
                ) : (
                  <a
                    className="underline"
                    href={
                      'https://developers.openai.com/api/docs/models/' +
                      r.name.toLowerCase().replace(' ', '-')
                    }
                  >
                    {r.name}
                  </a>
                )}
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {(['input', 'cached', 'output'] as const).map((k) => (
                  <Amount
                    key={k}
                    decimal
                    label={k}
                    value={r[k]}
                    set={(n) => setRates(rates.map((row) => (row === r ? { ...row, [k]: n } : row)))}
                  />
                ))}
              </div>
              <p>
                <strong className="text-xl text-blue-700">{money.format(cost * usage[3]!)}</strong> /
                month · {money.format(cost)} per request
              </p>
            </section>
          );
        })}
      </div>
      <p className="text-sm">
        Editable standard text pricing as of December 26, 2026. Check linked model pages for changes.
        Excludes tools, taxes and discounts.
      </p>
    </div>
  );
}
