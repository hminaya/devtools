'use client';
import { useState, useMemo } from 'react';
import ignore from 'ignore';
import { sanitize } from '../../../utils/promptSanitizer';
import { tokens } from './tokens';
import { Result, panel, action, Amount } from './shared';

type Source = { path: string; content: string; risky: boolean; selected: boolean };
const excluded =
  /(^|\/)(node_modules|vendor|dist|build|coverage|target|\.git|\.next|\.venv|__pycache__|\.env[^/]*|\.npmrc|\.netrc|id_rsa|id_ed25519|credentials[^/]*)(\/|$)|\.(pem|key|p12|lock|pdf|zip|png|jpe?g|gif|woff2?|mp[34]|map)$|package-lock\.json$/i;
async function readProject(files: File[]) {
  const entries = files
    .map((file) => ({ file, path: file.webkitRelativePath.split('/').slice(1).join('/') || file.name }))
    .filter(({ file, path }) => file.size <= 500000 && !excluded.test(path));
  const rules = new Map<string, ReturnType<typeof ignore>>();
  for (const { file, path } of entries) {
    if (file.name === '.gitignore')
      rules.set(path.slice(0, -10), ignore({ ignorecase: false }).add(await file.text()));
  }
  const sources: Source[] = [];
  let size = 0;
  for (const { file, path } of entries) {
    if (file.name === '.gitignore') continue;
    let skip = false;
    let base = '';
    for (const part of path.split('/')) {
      if (rules.get(base)?.ignores(path.slice(base.length))) {
        skip = true;
        break;
      }
      base += part + '/';
    }
    if (skip) continue;
    if (size + file.size > 5000000 || sources.length >= 500) break;
    let content: string;
    const buffer = await file.arrayBuffer();
    try {
      content = new TextDecoder('utf8', { fatal: true }).decode(buffer);
    } catch {
      continue;
    }
    if (content.includes('\0')) continue;
    size += file.size;
    const risky = sanitize(content).text !== content;
    sources.push({ path, content, risky, selected: !risky });
  }
  return sources.sort((a, b) => a.path.localeCompare(b.path));
}

function markdown(sources: Source[]) {
  if (!sources.length) return '';
  const tree: string[] = [];
  let previous: string[] = [];
  const sections = sources.map(({ path, content }) => {
    const parts = path.split('/');
    let start = 0;
    while (start < parts.length - 1 && previous[start] === parts[start]) start++;
    parts.forEach((name, i) => {
      if (i >= start) tree.push('  '.repeat(i) + name + (i < parts.length - 1 ? '/' : ''));
    });
    previous = parts;
    const fence = '~'.repeat(
      (content.match(/~+/g) || []).reduce((n, s) => Math.max(n, s.length + 1), 3),
    );
    return '## ' + path + '\n' + fence + '\n' + content + '\n' + fence;
  });
  return '# Project\n\n' + tree.map((line) => '    ' + line).join('\n') + '\n\n' + sections.join('\n\n');
}

export default function Project() {
  const [sources, setSources] = useState<Source[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(2);
  const text = useMemo(() => markdown(sources.filter((s) => s.selected)), [sources]);
  const count = useMemo(() => tokens(text), [text]);
  return (
    <div className="space-y-4">
      <div className={panel}>
        <label className="block font-semibold">
          Choose a local project folder
          <input
            className="block max-w-full mt-2"
            type="file"
            multiple
            {...{ webkitdirectory: '' }}
            disabled={busy}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              setBusy(true);
              setSources([]);
              setMessage('Reading files locally…');
              try {
                const result = await readProject(files);
                setSources(result);
                setMessage(
                  result.length +
                    ' files available · ' +
                    (files.length - result.length) +
                    ' skipped or beyond limits',
                );
              } catch {
                setMessage('Could not read this folder. Try a smaller accessible directory.');
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        <p>
          Respects .gitignore and skips common dependencies, builds, credentials and binary files. Reads
          up to 500 UTF-8 files, 500 KB each and 5 MB total. Potentially sensitive files start unchecked.
          Review paths and content before sharing.
        </p>
        <p role="status">{message}</p>
      </div>
      {sources.length > 0 && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div className="flex gap-3">
              {[true, false].map((on) => (
                <button
                  key={String(on)}
                  className={action}
                  onClick={() => setSources(sources.map((s) => ({ ...s, selected: on && !s.risky })))}
                >
                  {on ? 'Select unflagged' : 'Deselect all'}
                </button>
              ))}
            </div>
            <div className="max-h-72 overflow-auto">
              {sources.map((s) => (
                <label key={s.path} className="block font-mono text-xs break-all p-1">
                  <input
                    type="checkbox"
                    checked={s.selected}
                    onChange={() =>
                      setSources(
                        sources.map((item) => (item === s ? { ...s, selected: !s.selected } : item)),
                      )
                    }
                  />{' '}
                  {s.path} {s.risky && <strong className="text-amber-800">Review sensitive data</strong>}
                </label>
              ))}
            </div>
            <Amount label="Input USD per million tokens" decimal value={rate} set={setRate} />
            <p>
              {count} tokens (o200k_base) · ${((count * rate) / 1e6).toFixed(6)} estimated
            </p>
          </div>
          <Result text={text} file="project.md" />
        </div>
      )}
    </div>
  );
}
