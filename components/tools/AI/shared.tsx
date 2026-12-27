import CopyButton from '../../shared/CopyButton';
import TextArea from '../../shared/TextArea';

export const field = 'block w-full rounded-lg border border-slate-300 bg-white p-2 mt-1 text-slate-900';
export const panel =
  'rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4 text-sm text-slate-700';
export const action = 'rounded-lg bg-blue-600 text-white px-4 py-2 cursor-pointer disabled:opacity-50';
export function Amount({
  label,
  value,
  set,
  decimal = false,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  decimal?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step={decimal ? 'any' : 1}
        className={field}
        value={value || ''}
        placeholder="0"
        onChange={(e) => {
          const n = Math.max(0, Number(e.target.value));
          set(decimal ? n : Math.floor(n));
        }}
      />
    </label>
  );
}
export function Result({ text, file }: { text: string; file: string }) {
  return (
    <div className="space-y-3">
      <TextArea readOnly label={file} value={text} rows={13} />
      {text && (
        <div className="flex gap-3">
          <CopyButton text={text} />
          <button
            className={action}
            onClick={() => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
              a.download = file;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }}
          >
            Download
          </button>
        </div>
      )}
    </div>
  );
}
