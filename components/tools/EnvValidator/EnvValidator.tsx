'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ToolLayout from '../ToolLayout';
import TextArea from '../../shared/TextArea';
import CodeDisplay from '../../shared/CodeDisplay';
import CopyButton from '../../shared/CopyButton';
import Button from '../../shared/Button';
import {
  diffEnvs,
  exportEnvAsFormat,
  formatNormalizedEnv,
  generateEnvExample,
  maskDisplayValue,
  parseEnv,
  type EnvDiagnosticSeverity,
  type EnvExportFormat,
  type ExampleMaskMode,
} from '../../../utils/envParser';
import { trackToolEvent } from '../../../utils/analytics';

type ToolMode = 'validate' | 'export' | 'diff';
type DiffFilter = 'all' | 'diffs' | 'missing-in-b' | 'only-in-b' | 'changed' | 'unchanged';

const SAMPLE_PRESETS: Array<{ label: string; primary: string; secondary?: string }> = [
  {
    label: 'Next.js + Postgres',
    primary: `# Application
NODE_ENV=development
PORT=3000
NEXT_PUBLIC_APP_URL=https://app.example.com

# Database & Cache
DATABASE_URL="postgresql://postgres:dev_password_123@localhost:5432/myapp"
REDIS_URL=redis://localhost:6379

# Auth & Third-Party Keys
AUTH_SECRET=super_secret_local_auth_value_987654
STRIPE_SECRET_KEY=sk_test_51ExampleKeyValue1234567890
GITHUB_TOKEN=ghp_ExampleGitHubToken1234567890abcdef`,
    secondary: `# Application
NODE_ENV=production
PORT=8080
NEXT_PUBLIC_APP_URL=https://www.developers.do

# Database & Cache
DATABASE_URL="postgresql://prod_user:prod_secret_456@db.internal:5432/myapp"

# Auth & Third-Party Keys
AUTH_SECRET=prod_auth_secret_value_abcdef123456
SENTRY_DSN=https://public@sentry.example.com/42`,
  },
  {
    label: 'Docker Microservice',
    primary: `# Service runtime
export APP_NAME=billing-worker
LOG_LEVEL=info
WORKER_CONCURRENCY=4
ENABLE_METRICS=true

# Message broker
RABBITMQ_URL="amqp://guest:guest@rabbitmq:5672/"
JWT_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A\\n-----END PUBLIC KEY-----"`,
  },
  {
    label: 'Buggy .env (with issues)',
    primary: `# Intentionally flawed .env to test diagnostics
BAD-KEY=123
MISSING_EQUALS_LINE
PORT = 3000
APP_TITLE=My Awesome App
API_URL=https://example.com/path#fragment
EMPTY_VAR=
PORT=8080
DERIVED_URL=\${UNKNOWN_HOST}/api
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
UNCLOSED="hello world`,
  },
];

const EXPORT_FORMAT_OPTIONS: Array<{
  id: EnvExportFormat;
  label: string;
  language: string;
  filename: string;
}> = [
  { id: 'env-example', label: '.env.example', language: 'bash', filename: '.env.example' },
  { id: 'env-formatted', label: 'Formatted .env', language: 'bash', filename: '.env' },
  { id: 'json', label: 'JSON', language: 'json', filename: 'env.json' },
  { id: 'yaml', label: 'YAML', language: 'yaml', filename: 'env.yaml' },
  { id: 'docker-compose', label: 'Docker Compose', language: 'yaml', filename: 'compose.yaml' },
  { id: 'k8s-secret', label: 'K8s Secret', language: 'yaml', filename: 'k8s-secret.yaml' },
  { id: 'shell-export', label: 'Shell Export', language: 'bash', filename: 'env.sh' },
];

const SEVERITY_BADGE_STYLES: Record<EnvDiagnosticSeverity, string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-slate-200 bg-slate-50 text-slate-700',
};

const SEVERITY_TAG_STYLES: Record<EnvDiagnosticSeverity, string> = {
  error: 'bg-red-100 text-red-700',
  warning: 'bg-amber-100 text-amber-800',
  info: 'bg-slate-200 text-slate-700',
};

function EnvValidator() {
  const [mode, setMode] = useState<ToolMode>('validate');
  const [inputA, setInputA] = useState(SAMPLE_PRESETS[0]!.primary);
  const [inputB, setInputB] = useState(SAMPLE_PRESETS[0]!.secondary ?? '');
  const [revealSecrets, setRevealSecrets] = useState(false);

  // Export & .env.example options
  const [exportFormat, setExportFormat] = useState<EnvExportFormat>('env-example');
  const [maskMode, setMaskMode] = useState<ExampleMaskMode>('placeholder');
  const [preserveComments, setPreserveComments] = useState(true);
  const [preserveSafeDefaults, setPreserveSafeDefaults] = useState(true);
  const [deduplicate, setDeduplicate] = useState(true);
  const [stripExport, setStripExport] = useState(true);
  const [sortKeys, setSortKeys] = useState(false);
  const [redactExportSecrets, setRedactExportSecrets] = useState(true);

  // Diff options
  const [diffFilter, setDiffFilter] = useState<DiffFilter>('all');
  const [maskDiffValues, setMaskDiffValues] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastTrackedInput = useRef('');

  const parsed = useMemo(() => parseEnv(inputA), [inputA]);
  const diffResult = useMemo(() => diffEnvs(inputA, inputB), [inputA, inputB]);

  useEffect(() => {
    if (inputA.trim() && lastTrackedInput.current !== inputA) {
      trackToolEvent('tool_success', {
        tool_id: 'env-validator',
        action: 'Parse .env',
        value: parsed.stats.uniqueKeyCount,
      });
      lastTrackedInput.current = inputA;
    }
  }, [inputA, parsed.stats.uniqueKeyCount]);

  const activeExportMeta =
    EXPORT_FORMAT_OPTIONS.find((item) => item.id === exportFormat) ?? EXPORT_FORMAT_OPTIONS[0]!;

  const generatedOutput = useMemo(() => {
    if (exportFormat === 'env-example') {
      return generateEnvExample(parsed, {
        maskMode,
        preserveComments,
        preserveSafeDefaults,
        deduplicate,
        stripExport,
      });
    }
    if (exportFormat === 'env-formatted') {
      return formatNormalizedEnv(parsed, {
        sortKeys,
        stripExport,
        redactSecrets: redactExportSecrets,
      });
    }
    return exportEnvAsFormat(parsed, exportFormat, {
      redactSecrets: redactExportSecrets,
    });
  }, [
    parsed,
    exportFormat,
    maskMode,
    preserveComments,
    preserveSafeDefaults,
    deduplicate,
    stripExport,
    sortKeys,
    redactExportSecrets,
  ]);

  const filteredDiffItems = useMemo(() => {
    return diffResult.items.filter((item) => {
      if (diffFilter === 'all') return true;
      if (diffFilter === 'diffs') return item.status !== 'unchanged';
      return item.status === diffFilter;
    });
  }, [diffResult.items, diffFilter]);

  const missingForBSnippet = useMemo(() => {
    const missing = diffResult.items.filter((item) => item.status === 'missing-in-b' && item.entryA);
    if (missing.length === 0) return '';
    return missing
      .map((item) => `${item.key}=your_${item.key.toLowerCase()}_here`)
      .join('\n');
  }, [diffResult.items]);

  const handleLoadSample = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    trackToolEvent('tool_sample', {
      tool_id: 'env-validator',
      action: 'Load sample',
      label: preset.label,
    });
    setInputA(preset.primary);
    if (preset.secondary !== undefined) {
      setInputB(preset.secondary);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInputA(reader.result);
        trackToolEvent('tool_action', {
          tool_id: 'env-validator',
          action: 'Upload .env file',
        });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleDownloadOutput = () => {
    if (!generatedOutput) return;
    const blob = new Blob([generatedOutput + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeExportMeta.filename;
    link.click();
    URL.revokeObjectURL(url);
    trackToolEvent('tool_download', {
      tool_id: 'env-validator',
      action: `Download ${activeExportMeta.filename}`,
    });
  };

  const handleModeChange = (nextMode: ToolMode) => {
    setMode(nextMode);
    trackToolEvent('tool_action', {
      tool_id: 'env-validator',
      action: 'Switch mode',
      label: nextMode,
    });
  };

  return (
    <ToolLayout
      title=".env Validator & Diff"
      description="Validate .env syntax, catch duplicates and leaked secrets, generate .env.example, diff environments, and export to JSON, YAML, Docker Compose, or Kubernetes Secrets."
      fullWidth
    >
      <div className="space-y-6">
        {/* Top Mode Switcher + Samples + File Load */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div role="tablist" aria-label="Tool mode" className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'validate', label: 'Validate & Inspect' },
                { id: 'export', label: '.env.example & Export' },
                { id: 'diff', label: 'Diff Two .env Files' },
              ] as const
            ).map((tab) => {
              const isSelected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleModeChange(tab.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-blue-200 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
              Samples:
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleLoadSample(preset)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                {preset.label}
              </button>
            ))}
            <input
              ref={fileInputRef}
              type="file"
              accept=".env,.env.*,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              label="Load File"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            />
            <Button
              label="Clear"
              variant="secondary"
              onClick={() => {
                setInputA('');
                if (mode === 'diff') setInputB('');
              }}
              disabled={!inputA && (mode !== 'diff' || !inputB)}
            />
          </div>
        </div>

        {/* Single-file Input for Validate & Export modes */}
        {mode !== 'diff' && (
          <TextArea
            label=".env Content"
            value={inputA}
            onChange={setInputA}
            rows={9}
            placeholder={`NODE_ENV=development\nPORT=3000\nDATABASE_URL="postgresql://user:pass@localhost:5432/app"`}
            error={
              parsed.stats.errorCount > 0
                ? `${parsed.stats.errorCount} syntax ${parsed.stats.errorCount === 1 ? 'error' : 'errors'} found — see diagnostics below.`
                : undefined
            }
          />
        )}

        {/* Mode 1: Validate & Inspect */}
        {mode === 'validate' && (
          <div className="space-y-5">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-semibold text-slate-500">Unique Keys</div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {parsed.stats.uniqueKeyCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-semibold text-slate-500">Errors</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold ${
                    parsed.stats.errorCount > 0 ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {parsed.stats.errorCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-semibold text-slate-500">Warnings</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold ${
                    parsed.stats.warningCount > 0 ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {parsed.stats.warningCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-semibold text-slate-500">Duplicates</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold ${
                    parsed.stats.duplicateCount > 0 ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {parsed.stats.duplicateCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-semibold text-slate-500">Sensitive Keys</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold ${
                    parsed.stats.secretCount > 0 ? 'text-blue-600' : 'text-slate-900'
                  }`}
                >
                  {parsed.stats.secretCount}
                </div>
              </div>
            </div>

            {/* Diagnostics */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                  Diagnostics ({parsed.diagnostics.length})
                </span>
                {parsed.diagnostics.length === 0 && inputA.trim() !== '' && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Valid .env syntax
                  </span>
                )}
              </div>

              {parsed.diagnostics.length === 0 ? (
                <p className="text-sm text-slate-600">
                  {inputA.trim()
                    ? 'No syntax errors, duplicate keys, or formatting warnings detected.'
                    : 'Paste a .env file above or load a sample to run validation checks.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {parsed.diagnostics.map((diag, idx) => (
                    <div
                      key={`${diag.line}-${diag.code}-${idx}`}
                      className={`flex flex-wrap items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${SEVERITY_BADGE_STYLES[diag.severity]}`}
                    >
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase ${SEVERITY_TAG_STYLES[diag.severity]}`}
                      >
                        {diag.severity}
                      </span>
                      <span className="font-mono font-semibold">Line {diag.line}</span>
                      <span className="flex-1">{diag.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Parsed Entries Table */}
            {parsed.uniqueEntries.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                    Parsed Variables ({parsed.uniqueEntries.length})
                  </span>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={revealSecrets}
                      onChange={(e) => setRevealSecrets(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Reveal sensitive values
                  </label>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Line</th>
                        <th className="py-2 pr-3 font-semibold">Key</th>
                        <th className="py-2 pr-3 font-semibold">Value</th>
                        <th className="py-2 pr-3 font-semibold">Type</th>
                        <th className="py-2 font-semibold">Flags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsed.uniqueEntries.map((entry) => {
                        const isSecret = Boolean(entry.detectedSecretType) || entry.isSensitiveKey;
                        const shownValue =
                          isSecret && !revealSecrets && entry.value !== ''
                            ? maskDisplayValue(entry.value)
                            : entry.value;

                        return (
                          <tr key={entry.key} className="align-top">
                            <td className="py-2 pr-3 font-mono text-slate-500">{entry.line}</td>
                            <td className="py-2 pr-3 font-mono font-semibold text-slate-900">
                              {entry.key}
                            </td>
                            <td className="max-w-md break-all py-2 pr-3 font-mono text-slate-800">
                              {entry.value === '' ? (
                                <em className="text-slate-400">(empty)</em>
                              ) : (
                                shownValue
                              )}
                            </td>
                            <td className="py-2 pr-3">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                                {entry.inferredType}
                              </span>
                            </td>
                            <td className="py-2">
                              <div className="flex flex-wrap gap-1">
                                {entry.detectedSecretType && (
                                  <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                    {entry.detectedSecretType}
                                  </span>
                                )}
                                {!entry.detectedSecretType && entry.isSensitiveKey && (
                                  <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                                    Sensitive key
                                  </span>
                                )}
                                {entry.hasExport && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                    export
                                  </span>
                                )}
                                {entry.quoteStyle !== 'none' && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                    {entry.quoteStyle}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: .env.example & Export */}
        {mode === 'export' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Export format"
                className="flex flex-wrap gap-1.5"
              >
                {EXPORT_FORMAT_OPTIONS.map((opt) => {
                  const isSelected = exportFormat === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setExportFormat(opt.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-blue-200 ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <CopyButton text={generatedOutput} label={`Copy ${activeExportMeta.label}`} />
                <Button
                  label={`Download ${activeExportMeta.filename}`}
                  variant="secondary"
                  onClick={handleDownloadOutput}
                  disabled={!generatedOutput}
                />
              </div>
            </div>

            {/* Format-specific Controls */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              {exportFormat === 'env-example' ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-600">Placeholder style:</span>
                    {(
                      [
                        { id: 'placeholder', label: 'Placeholder' },
                        { id: 'empty', label: 'Empty (KEY=)' },
                        { id: 'type-hint', label: 'Type Hint' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMaskMode(item.id)}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          maskMode === item.id
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={preserveComments}
                      onChange={(e) => setPreserveComments(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Keep comments
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={preserveSafeDefaults}
                      onChange={(e) => setPreserveSafeDefaults(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Keep non-secret defaults
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={deduplicate}
                      onChange={(e) => setDeduplicate(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Deduplicate keys
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={stripExport}
                      onChange={(e) => setStripExport(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Strip &ldquo;export&rdquo;
                  </label>
                </>
              ) : (
                <>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={redactExportSecrets}
                      onChange={(e) => setRedactExportSecrets(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Redact sensitive values
                  </label>
                  {exportFormat === 'env-formatted' && (
                    <>
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={sortKeys}
                          onChange={(e) => setSortKeys(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        Sort keys A–Z
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={stripExport}
                          onChange={(e) => setStripExport(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        Strip &ldquo;export&rdquo;
                      </label>
                    </>
                  )}
                </>
              )}
            </div>

            <CodeDisplay
              code={generatedOutput || '# Enter valid .env entries above to generate output'}
              language={activeExportMeta.language}
              showLineNumbers
            />
          </div>
        )}

        {/* Mode 3: Diff Two .env Files */}
        {mode === 'diff' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <TextArea
                label="Environment A (Base, e.g. .env.local)"
                value={inputA}
                onChange={setInputA}
                rows={9}
                placeholder="NODE_ENV=development&#10;PORT=3000"
              />
              <TextArea
                label="Environment B (Target, e.g. .env.production)"
                value={inputB}
                onChange={setInputB}
                rows={9}
                placeholder="NODE_ENV=production&#10;PORT=8080"
              />
            </div>

            {/* Diff Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${diffResult.items.length})` },
                    {
                      id: 'diffs',
                      label: `Differences (${
                        diffResult.counts.missingInB +
                        diffResult.counts.onlyInB +
                        diffResult.counts.changed
                      })`,
                    },
                    { id: 'missing-in-b', label: `Missing in B (${diffResult.counts.missingInB})` },
                    { id: 'only-in-b', label: `Only in B (${diffResult.counts.onlyInB})` },
                    { id: 'changed', label: `Changed (${diffResult.counts.changed})` },
                    { id: 'unchanged', label: `Same (${diffResult.counts.unchanged})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setDiffFilter(pill.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      diffFilter === pill.id
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={maskDiffValues}
                    onChange={(e) => setMaskDiffValues(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Mask values
                </label>
                <Button
                  label="Swap A ↔ B"
                  variant="secondary"
                  onClick={() => {
                    const prevA = inputA;
                    setInputA(inputB);
                    setInputB(prevA);
                  }}
                />
              </div>
            </div>

            {/* Diff Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              {filteredDiffItems.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No keys match this filter. Paste two .env files above to compare keys and values.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 pr-3 font-semibold">Key</th>
                        <th className="py-2 pr-3 font-semibold">Environment A</th>
                        <th className="py-2 font-semibold">Environment B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredDiffItems.map((item) => {
                        const badgeMap: Record<typeof item.status, { label: string; cls: string }> = {
                          'missing-in-b': {
                            label: 'Missing in B',
                            cls: 'border-red-200 bg-red-50 text-red-700',
                          },
                          'only-in-b': {
                            label: 'Only in B',
                            cls: 'border-blue-200 bg-blue-50 text-blue-700',
                          },
                          changed: {
                            label: 'Changed',
                            cls: 'border-amber-200 bg-amber-50 text-amber-800',
                          },
                          unchanged: {
                            label: 'Same',
                            cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                          },
                        };

                        const badge = badgeMap[item.status];
                        const renderVal = (val: string | undefined) => {
                          if (val === undefined) return <em className="text-slate-400">—</em>;
                          if (val === '') return <em className="text-slate-400">(empty)</em>;
                          return maskDiffValues ? maskDisplayValue(val) : val;
                        };

                        return (
                          <tr key={item.key} className="align-top">
                            <td className="py-2 pr-3">
                              <span
                                className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-2 pr-3 font-mono font-semibold text-slate-900">
                              {item.key}
                            </td>
                            <td className="max-w-xs break-all py-2 pr-3 font-mono text-slate-700">
                              {renderVal(item.entryA?.value)}
                            </td>
                            <td className="max-w-xs break-all py-2 font-mono text-slate-700">
                              {renderVal(item.entryB?.value)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Missing Keys Snippet */}
            {missingForBSnippet && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">
                    Placeholder Snippet for Keys Missing in B ({diffResult.counts.missingInB})
                  </span>
                  <CopyButton text={missingForBSnippet} label="Copy missing keys" />
                </div>
                <CodeDisplay code={missingForBSnippet} language="bash" />
              </div>
            )}
          </div>
        )}

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          <strong className="font-semibold">100% Local Only:</strong>{' '}
          Your <code className="font-mono">.env</code> files, API keys, database URLs, and credentials are parsed and converted entirely in your browser. Nothing is ever uploaded or logged to a server.
        </div>
      </div>
    </ToolLayout>
  );
}

export default EnvValidator;
