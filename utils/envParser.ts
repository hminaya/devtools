export type EnvQuoteStyle = 'none' | 'single' | 'double' | 'backtick';

export type EnvDiagnosticSeverity = 'error' | 'warning' | 'info';

export interface EnvDiagnostic {
  line: number;
  severity: EnvDiagnosticSeverity;
  code: string;
  key?: string;
  message: string;
}

export interface EnvEntry {
  key: string;
  value: string;
  rawValue: string;
  line: number;
  endLine: number;
  quoteStyle: EnvQuoteStyle;
  hasExport: boolean;
  inlineComment?: string;
  inferredType: 'string' | 'number' | 'boolean' | 'url' | 'empty';
  isSensitiveKey: boolean;
  detectedSecretType?: string;
  references: string[];
}

export type EnvNode =
  | { type: 'blank'; line: number }
  | { type: 'comment'; line: number; text: string }
  | { type: 'entry'; entry: EnvEntry }
  | { type: 'invalid'; line: number; raw: string };

export interface ParsedEnvResult {
  nodes: EnvNode[];
  entries: EnvEntry[];
  uniqueEntries: EnvEntry[];
  diagnostics: EnvDiagnostic[];
  stats: {
    totalLines: number;
    entryCount: number;
    uniqueKeyCount: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
    secretCount: number;
    duplicateCount: number;
  };
}

export type ExampleMaskMode = 'empty' | 'placeholder' | 'type-hint';

export interface ExampleGeneratorOptions {
  maskMode: ExampleMaskMode;
  preserveComments: boolean;
  preserveSafeDefaults: boolean;
  deduplicate: boolean;
  stripExport: boolean;
}

export type EnvExportFormat =
  | 'env-example'
  | 'env-formatted'
  | 'json'
  | 'yaml'
  | 'docker-compose'
  | 'k8s-secret'
  | 'shell-export';

export interface EnvDiffItem {
  key: string;
  status: 'missing-in-b' | 'only-in-b' | 'changed' | 'unchanged';
  entryA?: EnvEntry;
  entryB?: EnvEntry;
}

export interface EnvDiffResult {
  items: EnvDiffItem[];
  counts: {
    missingInB: number;
    onlyInB: number;
    changed: number;
    unchanged: number;
  };
  parsedA: ParsedEnvResult;
  parsedB: ParsedEnvResult;
}

const VALID_KEY_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const SENSITIVE_KEY_REGEX =
  /(?:^|_)(?:SECRET|PASSWORD|PASSWD|PWD|TOKEN|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CLIENT_?SECRET|AUTH|CREDENTIAL|SIGNING_?KEY|ENCRYPTION_?KEY|JWT|BEARER|DSN|WEBHOOK_?SECRET|DATABASE_?URL|REDIS_?URL|MONGODB_?URI|CONNECTION_?STRING)(?:_|$)/i;

const SECRET_VALUE_DETECTORS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'AWS Access Key', pattern: /AKIA[0-9A-Z]{16}/ },
  { name: 'GitHub Token', pattern: /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/ },
  { name: 'Stripe Secret Key', pattern: /(?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,}/ },
  { name: 'Slack Token', pattern: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { name: 'Google API Key', pattern: /AIza[0-9A-Za-z\-_]{35}/ },
  { name: 'OpenAI / Anthropic Key', pattern: /sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}/ },
  { name: 'Private Key Block', pattern: /-----BEGIN (?:RSA |DSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'JWT Token', pattern: /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]+\.[A-Za-z0-9._-]+$/ },
  { name: 'URL with Embedded Credentials', pattern: /^[a-z][a-z0-9+.-]*:\/\/[^:\s/]+:[^@\s/]+@[^\s]+$/i },
];

const SAFE_DEFAULT_KEYS = new Set([
  'NODE_ENV',
  'PORT',
  'HOST',
  'HOSTNAME',
  'LOG_LEVEL',
  'TZ',
  'LANG',
  'DEBUG',
  'NEXT_TELEMETRY_DISABLED',
  'APP_ENV',
  'ENVIRONMENT',
]);

function inferValueType(value: string): EnvEntry['inferredType'] {
  if (value === '') return 'empty';
  const lower = value.toLowerCase();
  if (lower === 'true' || lower === 'false') return 'boolean';
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return 'number';
  if (/^[a-z][a-z0-9+.-]*:\/\/[^\s]+$/i.test(value)) return 'url';
  return 'string';
}

function detectSecretInValue(value: string): string | undefined {
  if (!value) return undefined;
  for (const detector of SECRET_VALUE_DETECTORS) {
    if (detector.pattern.test(value)) {
      return detector.name;
    }
  }
  return undefined;
}

function extractVariableReferences(value: string): string[] {
  const refs = new Set<string>();
  const bracedRegex = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::?[-+?]?[^}]*)?\}/g;
  const simpleRegex = /(?:^|[^\\$])\$([A-Za-z_][A-Za-z0-9_]*)/g;

  let match: RegExpExecArray | null;
  while ((match = bracedRegex.exec(value)) !== null) {
    if (match[1]) refs.add(match[1]);
  }
  while ((match = simpleRegex.exec(value)) !== null) {
    if (match[1]) refs.add(match[1]);
  }
  return Array.from(refs);
}

function unescapeDoubleQuoted(raw: string): string {
  let result = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') {
        result += '\n';
        i++;
        continue;
      }
      if (next === 'r') {
        result += '\r';
        i++;
        continue;
      }
      if (next === 't') {
        result += '\t';
        i++;
        continue;
      }
      if (next === '"' || next === '\\' || next === '$') {
        result += next;
        i++;
        continue;
      }
    }
    result += ch;
  }
  return result;
}

function stripUnquotedInlineComment(raw: string): { value: string; comment?: string; hasUnquotedHashNoSpace: boolean } {
  // Dotenv treats '#' preceded by whitespace as an inline comment.
  // A '#' directly attached to a token (e.g. abc#123) is kept, though risky across parsers.
  let hasUnquotedHashNoSpace = false;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '#') {
      if (i === 0 || /\s/.test(raw[i - 1]!)) {
        return {
          value: raw.slice(0, i).trim(),
          comment: raw.slice(i).trim(),
          hasUnquotedHashNoSpace,
        };
      }
      hasUnquotedHashNoSpace = true;
    }
  }
  return { value: raw.trim(), hasUnquotedHashNoSpace };
}

export function parseEnv(input: string): ParsedEnvResult {
  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized === '' ? [] : normalized.split('\n');
  const nodes: EnvNode[] = [];
  const entries: EnvEntry[] = [];
  const diagnostics: EnvDiagnostic[] = [];
  const seenKeys = new Map<string, number>();

  let i = 0;
  while (i < lines.length) {
    const lineNum = i + 1;
    const rawLine = lines[i]!;
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      nodes.push({ type: 'blank', line: lineNum });
      i++;
      continue;
    }

    if (trimmed.startsWith('#')) {
      nodes.push({ type: 'comment', line: lineNum, text: trimmed });
      i++;
      continue;
    }

    let hasExport = false;
    let working = rawLine.trimStart();
    if (/^export\s+/.test(working)) {
      hasExport = true;
      working = working.replace(/^export\s+/, '');
    }

    const eqIndex = working.indexOf('=');
    if (eqIndex === -1) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'MISSING_EQUALS',
        message: 'Missing "=" delimiter in assignment.',
      });
      nodes.push({ type: 'invalid', line: lineNum, raw: rawLine });
      i++;
      continue;
    }

    const rawKey = working.slice(0, eqIndex);
    const key = rawKey.trim();
    const afterEq = working.slice(eqIndex + 1);

    if (key === '') {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'EMPTY_KEY',
        message: 'Variable name before "=" cannot be empty.',
      });
      nodes.push({ type: 'invalid', line: lineNum, raw: rawLine });
      i++;
      continue;
    }

    if (rawKey !== key) {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'KEY_WHITESPACE',
        key,
        message: `Key "${key}" has whitespace before "=". Most dotenv parsers prefer KEY=value with no spaces around "=".`,
      });
    }

    if (!VALID_KEY_REGEX.test(key)) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'INVALID_KEY',
        key,
        message: `Invalid variable name "${key}". Use letters, numbers, and underscores only, and do not start with a digit.`,
      });
    } else if (/[a-z]/.test(key)) {
      diagnostics.push({
        line: lineNum,
        severity: 'info',
        code: 'LOWERCASE_KEY',
        key,
        message: `Key "${key}" contains lowercase characters. SCREAMING_SNAKE_CASE is recommended by convention.`,
      });
    }

    if (afterEq.length > 0 && /^\s+/.test(afterEq) && afterEq.trim() !== '') {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'SPACE_AFTER_EQUALS',
        key,
        message: `Whitespace right after "=" on "${key}" can break strict shell/dotenv parsers.`,
      });
    }

    const valueTrimStart = afterEq.trimStart();
    let quoteStyle: EnvQuoteStyle = 'none';
    let value = '';
    let rawValue = afterEq;
    let endLine = lineNum;
    let inlineComment: string | undefined;

    const firstChar = valueTrimStart[0];
    if (firstChar === '"' || firstChar === "'" || firstChar === '`') {
      quoteStyle = firstChar === '"' ? 'double' : firstChar === "'" ? 'single' : 'backtick';
      const quoteChar = firstChar;
      let content = '';
      let closed = false;
      let remainder = valueTrimStart.slice(1);
      let currentLineIdx = i;

      while (true) {
        let j = 0;
        while (j < remainder.length) {
          const ch = remainder[j]!;
          if (quoteChar === '"' && ch === '\\') {
            if (j + 1 < remainder.length) {
              content += ch + remainder[j + 1]!;
              j += 2;
              continue;
            }
          }
          if (ch === quoteChar) {
            closed = true;
            const trailing = remainder.slice(j + 1).trim();
            if (trailing.startsWith('#')) {
              inlineComment = trailing;
            } else if (trailing !== '') {
              diagnostics.push({
                line: currentLineIdx + 1,
                severity: 'warning',
                code: 'TRAILING_CHARACTERS',
                key,
                message: `Unexpected trailing text "${trailing}" after closing quote on "${key}".`,
              });
            }
            break;
          }
          content += ch;
          j++;
        }

        if (closed) {
          endLine = currentLineIdx + 1;
          i = currentLineIdx;
          break;
        }

        if (currentLineIdx + 1 >= lines.length) {
          diagnostics.push({
            line: lineNum,
            severity: 'error',
            code: 'UNCLOSED_QUOTE',
            key,
            message: `Unclosed ${quoteStyle} quote for "${key}" starting at line ${lineNum}.`,
          });
          endLine = currentLineIdx + 1;
          i = currentLineIdx;
          break;
        }

        content += '\n';
        currentLineIdx++;
        remainder = lines[currentLineIdx]!;
      }

      value = quoteChar === '"' ? unescapeDoubleQuoted(content) : content;
      rawValue = valueTrimStart;
    } else {
      const stripped = stripUnquotedInlineComment(afterEq);
      value = stripped.value;
      inlineComment = stripped.comment;

      if (stripped.hasUnquotedHashNoSpace) {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'UNQUOTED_HASH',
          key,
          message: `Unquoted "#" in value of "${key}". Quote the value so parsers do not truncate it as a comment.`,
        });
      }

      if (/\s/.test(value)) {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'UNQUOTED_WHITESPACE',
          key,
          message: `Unquoted value for "${key}" contains spaces. Wrap it in quotes for shell and Docker compatibility.`,
        });
      }
    }

    if (value === '') {
      diagnostics.push({
        line: lineNum,
        severity: 'info',
        code: 'EMPTY_VALUE',
        key,
        message: `"${key}" has an empty value.`,
      });
    }

    const previousLine = seenKeys.get(key);
    if (previousLine !== undefined) {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'DUPLICATE_KEY',
        key,
        message: `Duplicate key "${key}" (previously defined on line ${previousLine}).`,
      });
    }
    seenKeys.set(key, lineNum);

    const references = quoteStyle === 'single' ? [] : extractVariableReferences(value);
    for (const ref of references) {
      if (!seenKeys.has(ref) && ref !== key) {
        diagnostics.push({
          line: lineNum,
          severity: 'info',
          code: 'UNRESOLVED_REFERENCE',
          key,
          message: `"${key}" references "\${${ref}}", which is not defined earlier in this file.`,
        });
      }
    }

    const isSensitiveKey = SENSITIVE_KEY_REGEX.test(key);
    const detectedSecretType = detectSecretInValue(value);

    if (detectedSecretType) {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'REAL_SECRET_DETECTED',
        key,
        message: `Detected potential ${detectedSecretType} in "${key}". Never commit real secrets to version control.`,
      });
    }

    const entry: EnvEntry = {
      key,
      value,
      rawValue,
      line: lineNum,
      endLine,
      quoteStyle,
      hasExport,
      inlineComment,
      inferredType: inferValueType(value),
      isSensitiveKey,
      detectedSecretType,
      references,
    };

    entries.push(entry);
    nodes.push({ type: 'entry', entry });
    i++;
  }

  // Last value wins for duplicate keys, matching standard dotenv behavior
  const uniqueMap = new Map<string, EnvEntry>();
  for (const entry of entries) {
    uniqueMap.set(entry.key, entry);
  }
  const uniqueEntries = Array.from(uniqueMap.values());

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const infoCount = diagnostics.filter((d) => d.severity === 'info').length;
  const secretCount = uniqueEntries.filter((e) => Boolean(e.detectedSecretType) || (e.isSensitiveKey && e.value !== '')).length;
  const duplicateCount = entries.length - uniqueEntries.length;

  return {
    nodes,
    entries,
    uniqueEntries,
    diagnostics,
    stats: {
      totalLines: lines.length,
      entryCount: entries.length,
      uniqueKeyCount: uniqueEntries.length,
      errorCount,
      warningCount,
      infoCount,
      secretCount,
      duplicateCount,
    },
  };
}

export function formatEnvValue(value: string): string {
  if (value === '') return '';
  const needsQuotes =
    /[\s#'"`$\\]/.test(value) ||
    value.includes('\n') ||
    value.includes('\r') ||
    value.includes('\t');

  if (!needsQuotes) return value;

  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');

  return `"${escaped}"`;
}

function buildPlaceholderValue(entry: EnvEntry, maskMode: ExampleMaskMode): string {
  if (maskMode === 'empty') return '';

  if (maskMode === 'type-hint') {
    if (entry.inferredType === 'url') {
      const schemeMatch = entry.value.match(/^([a-z][a-z0-9+.-]*):\/\//i);
      const scheme = schemeMatch ? schemeMatch[1]!.toLowerCase() : 'https';
      return `"${scheme}://..."`;
    }
    if (entry.inferredType === 'boolean') return '<true|false>';
    if (entry.inferredType === 'number') return '<number>';
    return `<${entry.key.toLowerCase()}>`;
  }

  // placeholder mode
  if (entry.inferredType === 'url') {
    const schemeMatch = entry.value.match(/^([a-z][a-z0-9+.-]*):\/\//i);
    const scheme = schemeMatch ? schemeMatch[1]!.toLowerCase() : 'https';
    if (scheme === 'postgres' || scheme === 'postgresql') {
      return '"postgresql://user:password@localhost:5432/dbname"';
    }
    if (scheme === 'mysql') {
      return '"mysql://user:password@localhost:3306/dbname"';
    }
    if (scheme === 'redis' || scheme === 'rediss') {
      return `"${scheme}://localhost:6379"`;
    }
    if (scheme === 'mongodb' || scheme === 'mongodb+srv') {
      return `"${scheme}://user:password@localhost:27017/dbname"`;
    }
    return `"${scheme}://example.com"`;
  }
  if (entry.inferredType === 'boolean') return 'false';
  if (entry.inferredType === 'number') return '0';
  return `your_${entry.key.toLowerCase()}_here`;
}

function isSafeNonSecretDefault(entry: EnvEntry): boolean {
  if (entry.detectedSecretType || entry.isSensitiveKey) return false;
  if (SAFE_DEFAULT_KEYS.has(entry.key.toUpperCase())) return true;
  if (entry.inferredType === 'boolean' || entry.inferredType === 'number') return true;
  return false;
}

export function generateEnvExample(parsed: ParsedEnvResult, options: ExampleGeneratorOptions): string {
  const lastLineForKey = new Map<string, number>();
  for (const entry of parsed.entries) {
    lastLineForKey.set(entry.key, entry.line);
  }

  const outputLines: string[] = [];

  for (const node of parsed.nodes) {
    if (node.type === 'blank') {
      // Avoid stacking multiple blank lines
      if (outputLines.length > 0 && outputLines[outputLines.length - 1] !== '') {
        outputLines.push('');
      }
      continue;
    }

    if (node.type === 'comment') {
      if (options.preserveComments) {
        outputLines.push(node.text);
      }
      continue;
    }

    if (node.type === 'invalid') {
      continue;
    }

    const { entry } = node;
    if (options.deduplicate && lastLineForKey.get(entry.key) !== entry.line) {
      continue;
    }

    const prefix = entry.hasExport && !options.stripExport ? 'export ' : '';
    const keepDefault = options.preserveSafeDefaults && isSafeNonSecretDefault(entry);
    const val = keepDefault
      ? formatEnvValue(entry.value)
      : buildPlaceholderValue(entry, options.maskMode);

    outputLines.push(`${prefix}${entry.key}=${val}`);
  }

  while (outputLines.length > 0 && outputLines[outputLines.length - 1] === '') {
    outputLines.pop();
  }

  return outputLines.join('\n');
}

export function formatNormalizedEnv(
  parsed: ParsedEnvResult,
  options: { sortKeys: boolean; stripExport: boolean; redactSecrets: boolean }
): string {
  const entries = options.sortKeys
    ? [...parsed.uniqueEntries].sort((a, b) => a.key.localeCompare(b.key))
    : parsed.uniqueEntries;

  return entries
    .map((entry) => {
      const prefix = entry.hasExport && !options.stripExport ? 'export ' : '';
      const shouldRedact =
        options.redactSecrets && (Boolean(entry.detectedSecretType) || (entry.isSensitiveKey && entry.value !== ''));
      const value = shouldRedact ? '<REDACTED>' : entry.value;
      return `${prefix}${entry.key}=${formatEnvValue(value)}`;
    })
    .join('\n');
}

function getExportEntries(parsed: ParsedEnvResult, redactSecrets: boolean): Array<{ key: string; value: string }> {
  return parsed.uniqueEntries.map((entry) => {
    const shouldRedact =
      redactSecrets && (Boolean(entry.detectedSecretType) || (entry.isSensitiveKey && entry.value !== ''));
    return {
      key: entry.key,
      value: shouldRedact ? '<REDACTED>' : entry.value,
    };
  });
}

function formatYamlString(value: string): string {
  if (value === '') return '""';
  const needsQuotes =
    value === 'true' ||
    value === 'false' ||
    value === 'null' ||
    value === '~' ||
    /^-?\d+(?:\.\d+)?$/.test(value) ||
    /[:#{}[\],&*!|>'"%@`\n\r\t]/.test(value) ||
    /^\s|\s$/.test(value);

  if (!needsQuotes) return value;
  return JSON.stringify(value);
}

function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export function exportEnvAsFormat(
  parsed: ParsedEnvResult,
  format: Exclude<EnvExportFormat, 'env-example' | 'env-formatted'>,
  options: { redactSecrets: boolean }
): string {
  const pairs = getExportEntries(parsed, options.redactSecrets);

  if (format === 'json') {
    const obj: Record<string, string> = {};
    for (const pair of pairs) {
      obj[pair.key] = pair.value;
    }
    return JSON.stringify(obj, null, 2);
  }

  if (format === 'yaml') {
    if (pairs.length === 0) return '{}';
    return pairs.map((pair) => `${pair.key}: ${formatYamlString(pair.value)}`).join('\n');
  }

  if (format === 'docker-compose') {
    if (pairs.length === 0) {
      return 'services:\n  app:\n    environment: {}';
    }
    const envLines = pairs.map((pair) => `      ${pair.key}: ${formatYamlString(pair.value)}`).join('\n');
    return `services:\n  app:\n    environment:\n${envLines}`;
  }

  if (format === 'k8s-secret') {
    const dataLines =
      pairs.length === 0
        ? 'data: {}'
        : `data:\n${pairs.map((pair) => `  ${pair.key}: ${encodeBase64Utf8(pair.value)}`).join('\n')}`;

    return [
      'apiVersion: v1',
      'kind: Secret',
      'metadata:',
      '  name: app-secrets',
      'type: Opaque',
      dataLines,
    ].join('\n');
  }

  // shell-export
  return pairs
    .map((pair) => {
      const escaped = pair.value.replace(/'/g, "'\"'\"'");
      return `export ${pair.key}='${escaped}'`;
    })
    .join('\n');
}

export function diffEnvs(inputA: string, inputB: string): EnvDiffResult {
  const parsedA = parseEnv(inputA);
  const parsedB = parseEnv(inputB);

  const mapA = new Map(parsedA.uniqueEntries.map((e) => [e.key, e]));
  const mapB = new Map(parsedB.uniqueEntries.map((e) => [e.key, e]));

  const orderedKeys: string[] = [];
  const seen = new Set<string>();
  for (const e of parsedA.uniqueEntries) {
    if (!seen.has(e.key)) {
      seen.add(e.key);
      orderedKeys.push(e.key);
    }
  }
  for (const e of parsedB.uniqueEntries) {
    if (!seen.has(e.key)) {
      seen.add(e.key);
      orderedKeys.push(e.key);
    }
  }

  const items: EnvDiffItem[] = [];
  let missingInB = 0;
  let onlyInB = 0;
  let changed = 0;
  let unchanged = 0;

  for (const key of orderedKeys) {
    const entryA = mapA.get(key);
    const entryB = mapB.get(key);

    if (entryA && !entryB) {
      missingInB++;
      items.push({ key, status: 'missing-in-b', entryA });
    } else if (!entryA && entryB) {
      onlyInB++;
      items.push({ key, status: 'only-in-b', entryB });
    } else if (entryA && entryB) {
      if (entryA.value !== entryB.value) {
        changed++;
        items.push({ key, status: 'changed', entryA, entryB });
      } else {
        unchanged++;
        items.push({ key, status: 'unchanged', entryA, entryB });
      }
    }
  }

  return {
    items,
    counts: {
      missingInB,
      onlyInB,
      changed,
      unchanged,
    },
    parsedA,
    parsedB,
  };
}

export function maskDisplayValue(value: string): string {
  if (value === '') return '(empty)';
  if (value.length <= 6) return '••••••';
  return `${value.slice(0, 3)}••••${value.slice(-2)}`;
}
