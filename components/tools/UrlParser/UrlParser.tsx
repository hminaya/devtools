'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ToolLayout from '../ToolLayout';
import TextArea from '../../shared/TextArea';
import CodeDisplay from '../../shared/CodeDisplay';
import CopyButton from '../../shared/CopyButton';
import Button from '../../shared/Button';
import {
  annotateParams,
  buildUrlFromParts,
  buildUrlJsonSummary,
  parseUrl,
  type EditableUrlParts,
  type ParsedUrlResult,
} from '../../../utils/urlParser';
import { trackToolEvent } from '../../../utils/analytics';

const SAMPLE_URLS: Array<{ label: string; value: string }> = [
  {
    label: 'OAuth / Nested Redirect',
    value:
      'https://auth.example.com/oauth2/authorize?client_id=dev_app_9182&response_type=code&scope=openid%20profile%20email&redirect_uri=https%3A%2F%2Fapp.developers.do%2Fcallback%3Fnext%3D%2Fdashboard%26env%3Dprod&state=xyz123',
  },
  {
    label: 'UTM Tracking + Tags',
    value:
      'https://www.developers.do/tools/env-validator?tag=security&tag=devops&utm_source=newsletter&utm_medium=email&utm_campaign=launch_2026&fbclid=IwAR0ExampleClickId#diagnostics',
  },
  {
    label: 'JSON Filter Param',
    value:
      'https://api.example.com:8443/v2/orders?filter=%7B%22status%22%3A%22paid%22%2C%22minTotal%22%3A50%7D&limit=25&sort=-created_at',
  },
  {
    label: 'Hash Fragment Tokens',
    value:
      'https://app.example.com/auth/callback#access_token=demo_token_abc123&token_type=Bearer&expires_in=3600&state=ok',
  },
  {
    label: 'Localhost Dev API',
    value: 'http://localhost:3000/api/v1/users/42?include=roles,teams&active=true',
  },
];

const DEFAULT_URL = SAMPLE_URLS[0]!.value;

function createInitialState(): { rawUrl: string; parsed: ParsedUrlResult | null } {
  const outcome = parseUrl(DEFAULT_URL);
  return {
    rawUrl: DEFAULT_URL,
    parsed: outcome.ok ? outcome : null,
  };
}

function UrlParser() {
  const initial = useMemo(() => createInitialState(), []);
  const [rawUrl, setRawUrl] = useState(initial.rawUrl);
  const [parts, setParts] = useState<EditableUrlParts | null>(initial.parsed?.parts ?? null);
  const [showAuthFields, setShowAuthFields] = useState(
    Boolean(initial.parsed?.parts.username || initial.parsed?.parts.password)
  );
  const [builderError, setBuilderError] = useState<string | null>(null);
  const lastTrackedUrl = useRef('');

  const parsedOutcome = useMemo(() => parseUrl(rawUrl), [rawUrl]);

  useEffect(() => {
    if (parsedOutcome.ok && lastTrackedUrl.current !== rawUrl) {
      trackToolEvent('tool_success', {
        tool_id: 'url-parser',
        action: 'Parse URL',
        value: parsedOutcome.parts.params.length,
      });
      lastTrackedUrl.current = rawUrl;
    }
  }, [rawUrl, parsedOutcome]);

  const handleRawUrlChange = (nextRaw: string) => {
    setRawUrl(nextRaw);
    setBuilderError(null);
    const nextOutcome = parseUrl(nextRaw);
    if (nextOutcome.ok) {
      setParts(nextOutcome.parts);
      if (nextOutcome.parts.username || nextOutcome.parts.password) {
        setShowAuthFields(true);
      }
    } else {
      setParts(null);
    }
  };

  const applyPartsUpdate = (nextParts: EditableUrlParts) => {
    const annotated: EditableUrlParts = {
      ...nextParts,
      params: annotateParams(nextParts.params),
    };
    setParts(annotated);
    const built = buildUrlFromParts(annotated);
    if (built.ok) {
      setBuilderError(null);
      setRawUrl(built.url);
    } else {
      setBuilderError(built.error);
    }
  };

  const handleLoadSample = (label: string, value: string) => {
    trackToolEvent('tool_sample', {
      tool_id: 'url-parser',
      action: 'Load sample',
      label,
    });
    handleRawUrlChange(value);
  };

  const handleAddParam = () => {
    if (!parts) return;
    applyPartsUpdate({
      ...parts,
      params: [
        ...parts.params,
        {
          id: `param-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          key: '',
          value: '',
          isDuplicate: false,
          isTracking: false,
        },
      ],
    });
  };

  const handleUpdateParam = (id: string, field: 'key' | 'value', nextVal: string) => {
    if (!parts) return;
    applyPartsUpdate({
      ...parts,
      params: parts.params.map((p) => (p.id === id ? { ...p, [field]: nextVal } : p)),
    });
  };

  const handleRemoveParam = (id: string) => {
    if (!parts) return;
    applyPartsUpdate({
      ...parts,
      params: parts.params.filter((p) => p.id !== id),
    });
  };

  const handleMoveParam = (index: number, direction: -1 | 1) => {
    if (!parts) return;
    const target = index + direction;
    if (target < 0 || target >= parts.params.length) return;
    const next = [...parts.params];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    applyPartsUpdate({ ...parts, params: next });
  };

  const handleStripTracking = () => {
    if (!parts) return;
    trackToolEvent('tool_action', {
      tool_id: 'url-parser',
      action: 'Strip tracking params',
    });
    applyPartsUpdate({
      ...parts,
      params: parts.params.filter((p) => !p.isTracking),
    });
  };

  const handleSortParams = () => {
    if (!parts) return;
    trackToolEvent('tool_action', {
      tool_id: 'url-parser',
      action: 'Sort params',
    });
    applyPartsUpdate({
      ...parts,
      params: [...parts.params].sort((a, b) => a.key.localeCompare(b.key)),
    });
  };

  const handleDeduplicateParams = () => {
    if (!parts) return;
    const seen = new Map<string, number>();
    parts.params.forEach((p, idx) => {
      if (p.key) seen.set(p.key, idx);
    });
    applyPartsUpdate({
      ...parts,
      params: parts.params.filter((p, idx) => !p.key || seen.get(p.key) === idx),
    });
  };

  const handleRemoveEmptyParams = () => {
    if (!parts) return;
    applyPartsUpdate({
      ...parts,
      params: parts.params.filter((p) => p.key.trim() !== '' && p.value !== ''),
    });
  };

  const parsed = parsedOutcome.ok ? parsedOutcome : null;
  const jsonSummary = useMemo(() => (parsed ? buildUrlJsonSummary(parsed) : ''), [parsed]);

  return (
    <ToolLayout
      title="URL Parser & Query String Builder"
      description="Inspect URL components, decode nested redirect URLs and JSON params, strip tracking parameters, and build URLs interactively."
      fullWidth
    >
      <div className="space-y-6">
        {/* Sample Presets Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
            Samples:
          </span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleLoadSample(sample.label, sample.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              {sample.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <Button
              label="Clear"
              variant="secondary"
              onClick={() => handleRawUrlChange('')}
              disabled={!rawUrl}
            />
          </div>
        </div>

        {/* Raw URL Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
              URL Input & Live Output
            </span>
            {parsed && <CopyButton text={parsed.href} label="Copy URL" />}
          </div>
          <TextArea
            value={rawUrl}
            onChange={handleRawUrlChange}
            rows={3}
            placeholder="https://api.example.com/v1/search?q=hello+world&page=2#results"
            error={
              (!parsedOutcome.ok && rawUrl.trim() ? parsedOutcome.error : undefined) ??
              builderError ??
              undefined
            }
          />
        </div>

        {/* Diagnostics Banner */}
        {parsed && parsed.diagnostics.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <div className="space-y-1">
              {parsed.diagnostics.map((diag, idx) => (
                <div key={`${diag.code}-${idx}`} className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      diag.severity === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {diag.severity}
                  </span>
                  <span>{diag.message}</span>
                </div>
              ))}
            </div>
            {parsed.trackingCount > 0 && (
              <button
                type="button"
                onClick={handleStripTracking}
                className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
              >
                Strip {parsed.trackingCount} tracking {parsed.trackingCount === 1 ? 'param' : 'params'}
              </button>
            )}
          </div>
        )}

        {/* Main Interactive Editor + Inspector */}
        {parsed && parts && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Left Column: URL Components + Query Builder */}
            <div className="space-y-5 xl:col-span-7">
              {/* URL Components */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                    URL Components
                  </span>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>
                      Origin:{' '}
                      <code className="font-mono font-semibold text-slate-800">{parsed.origin}</code>
                    </span>
                    {parsed.effectivePort && (
                      <span>
                        Effective port:{' '}
                        <code className="font-mono font-semibold text-slate-800">
                          {parsed.effectivePort}
                        </code>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAuthFields((v) => !v)}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {showAuthFields ? 'Hide auth' : '+ Auth fields'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <label className="flex flex-col gap-1 sm:col-span-3">
                    <span className="text-[11px] font-semibold text-slate-600">Protocol</span>
                    <input
                      type="text"
                      value={parts.protocol}
                      onChange={(e) => applyPartsUpdate({ ...parts, protocol: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      placeholder="https"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-6">
                    <span className="text-[11px] font-semibold text-slate-600">Hostname</span>
                    <input
                      type="text"
                      value={parts.hostname}
                      onChange={(e) => applyPartsUpdate({ ...parts, hostname: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      placeholder="example.com"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-3">
                    <span className="text-[11px] font-semibold text-slate-600">Port</span>
                    <input
                      type="text"
                      value={parts.port}
                      onChange={(e) => applyPartsUpdate({ ...parts, port: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      placeholder={parsed.effectivePort || 'default'}
                    />
                  </label>

                  {showAuthFields && (
                    <>
                      <label className="flex flex-col gap-1 sm:col-span-6">
                        <span className="text-[11px] font-semibold text-slate-600">Username</span>
                        <input
                          type="text"
                          value={parts.username}
                          onChange={(e) => applyPartsUpdate({ ...parts, username: e.target.value })}
                          className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                          placeholder="username"
                        />
                      </label>
                      <label className="flex flex-col gap-1 sm:col-span-6">
                        <span className="text-[11px] font-semibold text-slate-600">Password</span>
                        <input
                          type="text"
                          value={parts.password}
                          onChange={(e) => applyPartsUpdate({ ...parts, password: e.target.value })}
                          className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                          placeholder="password"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1 sm:col-span-7">
                    <span className="text-[11px] font-semibold text-slate-600">Pathname</span>
                    <input
                      type="text"
                      value={parts.pathname}
                      onChange={(e) => applyPartsUpdate({ ...parts, pathname: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      placeholder="/api/v1/items"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-5">
                    <span className="text-[11px] font-semibold text-slate-600">Hash Fragment</span>
                    <input
                      type="text"
                      value={parts.hash}
                      onChange={(e) => applyPartsUpdate({ ...parts, hash: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      placeholder="section-name"
                    />
                  </label>
                </div>

                {parsed.pathSegments.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <span className="text-[11px] font-semibold text-slate-500">Path segments:</span>
                    {parsed.pathSegments.map((segment, idx) => (
                      <span
                        key={`${segment}-${idx}`}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                      >
                        /{segment}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Query String Builder */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                    Query Parameters ({parts.params.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSortParams}
                      disabled={parts.params.length < 2}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Sort A–Z
                    </button>
                    <button
                      type="button"
                      onClick={handleDeduplicateParams}
                      disabled={!parts.params.some((p) => p.isDuplicate)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Deduplicate
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveEmptyParams}
                      disabled={!parts.params.some((p) => p.key.trim() === '' || p.value === '')}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Remove Empty
                    </button>
                    <button
                      type="button"
                      onClick={handleAddParam}
                      className="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-blue-700"
                    >
                      + Add Parameter
                    </button>
                  </div>
                </div>

                {parts.params.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                    No query parameters. Click <strong>+ Add Parameter</strong> to build a query string.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {parts.params.map((param, idx) => (
                      <div
                        key={param.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={param.key}
                            onChange={(e) => handleUpdateParam(param.id, 'key', e.target.value)}
                            placeholder="key"
                            aria-label={`Parameter ${idx + 1} key`}
                            className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                          />
                          <span className="font-mono text-xs text-slate-400">=</span>
                          <input
                            type="text"
                            value={param.value}
                            onChange={(e) => handleUpdateParam(param.id, 'value', e.target.value)}
                            placeholder="value"
                            aria-label={`Parameter ${idx + 1} value`}
                            className="min-w-[180px] flex-[2] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveParam(idx, -1)}
                              disabled={idx === 0}
                              title="Move up"
                              aria-label="Move parameter up"
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveParam(idx, 1)}
                              disabled={idx === parts.params.length - 1}
                              title="Move down"
                              aria-label="Move parameter down"
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParam(param.id)}
                              title="Remove parameter"
                              aria-label="Remove parameter"
                              className="rounded border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        {/* Parameter badges & nested decoded previews */}
                        {(param.isDuplicate ||
                          param.isTracking ||
                          param.nestedUrl ||
                          param.jsonPreview) && (
                          <div className="mt-2 space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {param.isDuplicate && (
                                <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Duplicate key
                                </span>
                              )}
                              {param.isTracking && (
                                <span className="rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                                  Tracking param
                                </span>
                              )}
                              {param.nestedUrl && (
                                <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                  Nested URL ({param.nestedUrl.hostname})
                                </span>
                              )}
                              {param.jsonPreview && (
                                <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  JSON payload
                                </span>
                              )}
                            </div>

                            {param.nestedUrl && (
                              <div className="rounded-lg border border-blue-100 bg-white p-2.5 text-[11px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-600">
                                    Decoded Nested URL
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRawUrlChange(param.nestedUrl!.href)}
                                    className="font-semibold text-blue-600 hover:underline"
                                  >
                                    Inspect nested URL →
                                  </button>
                                </div>
                                <div className="mt-1 break-all font-mono text-slate-800">
                                  {param.nestedUrl.origin}
                                  {param.nestedUrl.pathname}
                                </div>
                                {param.nestedUrl.params.length > 0 && (
                                  <div className="mt-1.5 space-y-0.5 border-t border-slate-100 pt-1.5">
                                    {param.nestedUrl.params.map((np, nIdx) => (
                                      <div key={`${np.key}-${nIdx}`} className="flex gap-2 font-mono">
                                        <span className="font-semibold text-slate-600">{np.key}:</span>
                                        <span className="break-all text-slate-800">{np.value}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {param.jsonPreview && (
                              <pre className="overflow-x-auto rounded-lg border border-emerald-100 bg-white p-2.5 font-mono text-[11px] leading-4 text-slate-800">
                                {param.jsonPreview}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Hash Params & Structured JSON */}
            <div className="space-y-4 xl:col-span-5">
              {parsed.hashParams.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                    Hash Fragment Parameters ({parsed.hashParams.length})
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {parsed.hashParams.map((hp, idx) => (
                      <div key={`${hp.key}-${idx}`} className="flex items-start gap-3 py-1.5">
                        <span className="w-1/3 shrink-0 break-all font-mono font-semibold text-slate-700">
                          {hp.key}
                        </span>
                        <span className="break-all font-mono text-slate-900">
                          {hp.value || <em className="text-slate-400">(empty)</em>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">
                    Parsed URL (JSON)
                  </span>
                  <CopyButton text={jsonSummary} label="Copy JSON" />
                </div>
                <CodeDisplay code={jsonSummary} language="json" showLineNumbers />
              </div>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          <strong className="font-semibold">100% Local Only:</strong>{' '}
          URL parsing, query string building, and nested redirect decoding run entirely in your browser. Tokens, OAuth state, and callback URLs are never sent to any server.
        </div>
      </div>
    </ToolLayout>
  );
}

export default UrlParser;
