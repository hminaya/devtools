'use client';
import { useMemo, useState } from 'react';
import { Amount, panel } from './shared';
import { tokens } from './tokens';
import TextArea from '../../shared/TextArea';
export default function Context() {
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState('');
  const [limit, setLimit] = useState(128000);
  const [reserve, setReserve] = useState(4096);
  const [files, setFiles] = useState<File[]>([]);
  const [fileCount, setFileCount] = useState(0);
  const [error, setError] = useState('');
  const input = useMemo(() => tokens(prompt) + tokens(history), [prompt, history]);
  const used = input + fileCount + reserve;
  const left = limit - used;
  return (
    <div className="space-y-5">
      <div className={panel}>
        <div className="flex gap-3 flex-wrap">
          {[8192, 32000, 128000, 200000, 1047576].map((n) => (
            <button key={n} className="text-blue-700 underline" onClick={() => setLimit(n)}>
              {n === 1047576 ? 'GPT-4.1' : n.toLocaleString('en-US')}
            </button>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Amount label="Context limit" value={limit} set={setLimit} />
          <Amount label="Reserved reply tokens" value={reserve} set={setReserve} />
        </div>
        <div className="flex h-3 rounded-full overflow-hidden bg-slate-200">
          {[input, fileCount, reserve].map((n, i) => (
            <div
              key={i}
              className={['bg-blue-600', 'bg-teal-600', 'bg-amber-500'][i]}
              style={{ width: (100 * n) / Math.max(limit, used, 1) + '%' }}
            />
          ))}
        </div>
        <p>
          <span className="text-blue-700">{input} text</span> ·{' '}
          <span className="text-teal-700">{fileCount} files</span> ·{' '}
          <span className="text-amber-800">{reserve} reserved</span>
        </p>
        <strong className={left < 0 ? 'text-red-700' : 'text-slate-900'}>
          {Math.abs(left).toLocaleString('en-US')} tokens {left < 0 ? 'over budget' : 'remaining'}
        </strong>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TextArea label="System instructions and history" value={history} onChange={setHistory} />
        <TextArea label="Prompt" value={prompt} onChange={setPrompt} />
      </div>
      <label className="block">
        Add UTF-8 text files (5 MB total)
        <input
          className="block max-w-full"
          type="file"
          multiple
          onChange={async (e) => {
            const list = Array.from(e.target.files || []);
            const el = e.currentTarget;
            el.disabled = true;
            setError('');
            setFileCount(0);
            setFiles([]);
            try {
              if (list.reduce((s, f) => s + f.size, 0) > 5000000) throw Error();
              const contents = await Promise.all(
                list.map(async (f) =>
                  new TextDecoder('utf8', { fatal: true }).decode(await f.arrayBuffer()),
                ),
              );
              setFileCount(contents.reduce((s, t) => s + tokens(t), 0));
              setFiles(list);
            } catch {
              el.value = '';
              setError('Choose readable UTF-8 files totaling up to 5 MB.');
            } finally {
              el.disabled = false;
            }
          }}
        />
      </label>
      {error || files.map((f) => f.name).join(', ')}
      <p className="text-sm">
        Estimates use o200k_base. Message formatting, tool definitions and other tokenizers can change
        actual usage. Check the model’s separate output cap.
      </p>
    </div>
  );
}
