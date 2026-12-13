export interface QueryParamEntry {
  id: string;
  key: string;
  value: string;
  isDuplicate: boolean;
  isTracking: boolean;
  nestedUrl?: ParsedUrlSummary;
  jsonPreview?: string;
}

export interface ParsedUrlSummary {
  href: string;
  origin: string;
  protocol: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  params: Array<{ key: string; value: string }>;
}

export interface UrlDiagnostic {
  severity: 'warning' | 'info';
  code: string;
  message: string;
}

export interface EditableUrlParts {
  protocol: string;
  username: string;
  password: string;
  hostname: string;
  port: string;
  pathname: string;
  hash: string;
  params: QueryParamEntry[];
}

export interface ParsedUrlResult {
  ok: true;
  parts: EditableUrlParts;
  href: string;
  origin: string;
  effectivePort: string;
  pathSegments: string[];
  hashParams: Array<{ key: string; value: string }>;
  diagnostics: UrlDiagnostic[];
  assumedScheme: boolean;
  trackingCount: number;
}

export type ParseUrlOutcome =
  | ParsedUrlResult
  | {
      ok: false;
      error: string;
    };

const DEFAULT_PORTS: Record<string, string> = {
  'http:': '80',
  'https:': '443',
  'ws:': '80',
  'wss:': '443',
  'ftp:': '21',
  'ssh:': '22',
  'postgres:': '5432',
  'postgresql:': '5432',
  'mysql:': '3306',
  'redis:': '6379',
  'rediss:': '6379',
  'mongodb:': '27017',
};

const TRACKING_PARAM_EXACT = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'twclid',
  'ttclid',
  'li_fat_id',
  'mc_cid',
  'mc_eid',
  'yclid',
  'igshid',
  'si',
  '_hsenc',
  '_hsmi',
  'hsctatracking',
  'vero_id',
  'mkt_tok',
]);

export function isTrackingParam(key: string): boolean {
  const lower = key.trim().toLowerCase();
  if (!lower) return false;
  if (lower.startsWith('utm_')) return true;
  return TRACKING_PARAM_EXACT.has(lower);
}

function tryParseNestedUrl(value: string): ParsedUrlSummary | undefined {
  const trimmed = value.trim();
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    return undefined;
  }
  try {
    const nested = new URL(trimmed);
    const params: Array<{ key: string; value: string }> = [];
    nested.searchParams.forEach((v, k) => {
      params.push({ key: k, value: v });
    });
    return {
      href: nested.href,
      origin: nested.origin,
      protocol: nested.protocol,
      hostname: nested.hostname,
      port: nested.port,
      pathname: nested.pathname,
      search: nested.search,
      hash: nested.hash,
      params,
    };
  } catch {
    return undefined;
  }
}

function tryParseJsonPreview(value: string): string | undefined {
  const trimmed = value.trim();
  if (
    !(
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    )
  ) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(trimmed);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return undefined;
  }
}

function parseHashParams(hash: string): Array<{ key: string; value: string }> {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw || !raw.includes('=')) return [];
  // Ignore route-like hashes such as #/dashboard unless they include query params
  const queryPart = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : raw;
  if (raw.startsWith('/') && !raw.includes('?')) return [];
  if (!queryPart.includes('=')) return [];

  const params = new URLSearchParams(queryPart);
  const result: Array<{ key: string; value: string }> = [];
  params.forEach((value, key) => {
    result.push({ key, value });
  });
  return result;
}

function makeParamId(index: number): string {
  return `param-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

export function annotateParams(rawPairs: Array<{ id?: string; key: string; value: string }>): QueryParamEntry[] {
  const keyCounts = new Map<string, number>();
  for (const pair of rawPairs) {
    if (pair.key !== '') {
      keyCounts.set(pair.key, (keyCounts.get(pair.key) ?? 0) + 1);
    }
  }

  return rawPairs.map((pair, idx) => ({
    id: pair.id ?? makeParamId(idx),
    key: pair.key,
    value: pair.value,
    isDuplicate: pair.key !== '' && (keyCounts.get(pair.key) ?? 0) > 1,
    isTracking: isTrackingParam(pair.key),
    nestedUrl: tryParseNestedUrl(pair.value),
    jsonPreview: tryParseJsonPreview(pair.value),
  }));
}

export function parseUrl(rawInput: string): ParseUrlOutcome {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a URL to parse and inspect.' };
  }

  let candidate = trimmed;
  let assumedScheme = false;

  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
    assumedScheme = true;
  } else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    // Allow scheme-less host/path inputs like localhost:3000/api or example.com/search?q=1
    if (/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)(?::\d+)?(?:[/?#].*)?$/.test(candidate)) {
      const isLocal = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::|\/|$)/i.test(candidate);
      candidate = `${isLocal ? 'http' : 'https'}://${candidate}`;
      assumedScheme = true;
    } else if (candidate.startsWith('/') || candidate.startsWith('?')) {
      candidate = `https://example.com${candidate}`;
      assumedScheme = true;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      error: 'Invalid URL format. Include a scheme like https:// or a valid hostname.',
    };
  }

  const rawPairs: Array<{ key: string; value: string }> = [];
  parsed.searchParams.forEach((value, key) => {
    rawPairs.push({ key, value });
  });

  const params = annotateParams(rawPairs);
  const trackingCount = params.filter((p) => p.isTracking).length;
  const duplicateKeys = Array.from(
    new Set(params.filter((p) => p.isDuplicate).map((p) => p.key))
  );

  const diagnostics: UrlDiagnostic[] = [];

  if (assumedScheme) {
    diagnostics.push({
      severity: 'info',
      code: 'ASSUMED_SCHEME',
      message: `No scheme was provided; parsed using "${parsed.protocol}//".`,
    });
  }

  if (parsed.username || parsed.password) {
    diagnostics.push({
      severity: 'warning',
      code: 'EMBEDDED_CREDENTIALS',
      message: 'URL contains embedded username/password credentials. Remove credentials before sharing.',
    });
  }

  if (
    parsed.protocol === 'http:' &&
    parsed.hostname !== 'localhost' &&
    parsed.hostname !== '127.0.0.1' &&
    parsed.hostname !== '::1'
  ) {
    diagnostics.push({
      severity: 'info',
      code: 'INSECURE_HTTP',
      message: 'Uses plain http:// on a non-localhost hostname.',
    });
  }

  if (duplicateKeys.length > 0) {
    diagnostics.push({
      severity: 'info',
      code: 'DUPLICATE_PARAMS',
      message: `Duplicate query parameter ${duplicateKeys.length === 1 ? 'key' : 'keys'}: ${duplicateKeys.join(', ')}.`,
    });
  }

  if (trackingCount > 0) {
    diagnostics.push({
      severity: 'info',
      code: 'TRACKING_PARAMS',
      message: `${trackingCount} tracking ${trackingCount === 1 ? 'parameter' : 'parameters'} detected (UTM / ad click IDs).`,
    });
  }

  const pathSegments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  const effectivePort = parsed.port || DEFAULT_PORTS[parsed.protocol] || '';
  const hashParams = parseHashParams(parsed.hash);

  return {
    ok: true,
    parts: {
      protocol: parsed.protocol.replace(/:$/, ''),
      username: decodeSafe(parsed.username),
      password: decodeSafe(parsed.password),
      hostname: parsed.hostname,
      port: parsed.port,
      pathname: parsed.pathname,
      hash: parsed.hash.replace(/^#/, ''),
      params,
    },
    href: parsed.href,
    origin: parsed.origin === 'null' ? `${parsed.protocol}//${parsed.host}` : parsed.origin,
    effectivePort,
    pathSegments,
    hashParams,
    diagnostics,
    assumedScheme,
    trackingCount,
  };
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function buildUrlFromParts(parts: EditableUrlParts): { ok: true; url: string } | { ok: false; error: string } {
  const protocol = parts.protocol.trim().replace(/:$/, '') || 'https';
  const hostname = parts.hostname.trim();

  if (!hostname) {
    return { ok: false, error: 'Hostname cannot be empty.' };
  }

  try {
    const url = new URL(`${protocol}://${hostname}`);
    if (parts.username) url.username = parts.username;
    if (parts.password) url.password = parts.password;
    if (parts.port.trim()) {
      const portNum = Number(parts.port.trim());
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        return { ok: false, error: 'Port must be an integer between 1 and 65535.' };
      }
      url.port = String(portNum);
    }

    const rawPath = parts.pathname.trim();
    url.pathname = rawPath ? (rawPath.startsWith('/') ? rawPath : `/${rawPath}`) : '/';

    for (const param of parts.params) {
      if (param.key === '' && param.value === '') continue;
      url.searchParams.append(param.key, param.value);
    }

    const rawHash = parts.hash.trim().replace(/^#/, '');
    if (rawHash) {
      url.hash = rawHash;
    }

    return { ok: true, url: url.href };
  } catch {
    return { ok: false, error: 'Unable to construct a valid URL from the edited fields.' };
  }
}

export function buildUrlJsonSummary(result: ParsedUrlResult): string {
  const queryObject: Record<string, string | string[]> = {};
  for (const param of result.parts.params) {
    if (!param.key) continue;
    const existing = queryObject[param.key];
    if (existing === undefined) {
      queryObject[param.key] = param.value;
    } else if (Array.isArray(existing)) {
      existing.push(param.value);
    } else {
      queryObject[param.key] = [existing, param.value];
    }
  }

  const payload = {
    href: result.href,
    origin: result.origin,
    protocol: result.parts.protocol,
    hostname: result.parts.hostname,
    port: result.parts.port || null,
    effectivePort: result.effectivePort || null,
    pathname: result.parts.pathname,
    pathSegments: result.pathSegments,
    query: queryObject,
    hash: result.parts.hash ? `#${result.parts.hash}` : null,
    ...(result.hashParams.length > 0
      ? {
          hashParams: Object.fromEntries(result.hashParams.map((p) => [p.key, p.value])),
        }
      : {}),
  };

  return JSON.stringify(payload, null, 2);
}
