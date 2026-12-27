import { scanSecrets } from './secretsScanner';

export function sanitize(source: string, custom = '') {
  const replacements = new Map<string, string>();
  const counts = new Map<string, number>();
  function mask(kind: string, value: string) {
    if (!replacements.has(value)) {
      let i = counts.get(kind) || 0;
      while (source.includes('[' + kind + '_' + ++i + ']')) {}
      counts.set(kind, i);
      replacements.set(value, '[' + kind + '_' + i + ']');
    }
    return replacements.get(value)!;
  }
  let text = source
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, (v) =>
      mask('KEY', v),
    )
    .replace(/(\b(?:Bearer|Basic)\s+)([^\s"',;]+)/gi, (_, prefix, v) => prefix + mask('TOKEN', v))
    .replace(
      /((?:password|passwd|secret|token|api[_-]?key)["']?\s*[:=]\s*)("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;}&]+)/gi,
      (_, prefix, v) => prefix + mask('SECRET', v),
    )
    .replace(/\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w-]{8,}/g, (v) => mask('TOKEN', v));
  for (const { match } of scanSecrets(text)) {
    if (text.includes(match)) text = text.replaceAll(match, mask('SECRET', match));
  }
  text = text
    .replace(/(?<![\w.+%-])[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi, (v) => mask('EMAIL', v))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, (v) => mask('IP', v))
    .replace(/\b[\w.-]+\.(?:internal|local|corp|lan)\b/gi, (v) => mask('HOST', v));
  for (const literal of custom
    .split(/\r?\n/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)) {
    if (text.includes(literal)) text = text.replaceAll(literal, mask('CUSTOM', literal));
  }
  return { text, replacements };
}
