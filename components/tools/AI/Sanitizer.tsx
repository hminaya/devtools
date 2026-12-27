'use client';
import { useMemo, useState } from 'react';
import TextArea from '../../shared/TextArea';
import { sanitize } from '../../../utils/promptSanitizer';
import { Result, panel } from './shared';
export default function Sanitizer() {
  const [source, setSource] = useState('');
  const [custom, setCustom] = useState('');
  const [reply, setReply] = useState('');
  const { text, replacements } = useMemo(() => sanitize(source, custom), [source, custom]);
  const reverse = new Map([...replacements].map(([v, k]) => [k, v]));
  return (
    <div className="space-y-4">
      <div className={panel}>
        Checks credentials, emails, IPv4 addresses and common internal hostnames locally. Review the
        result before sharing. Patterns can miss sensitive data or flag harmless text.
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <TextArea
            label="Original prompt"
            value={source}
            onChange={(v) => {
              setSource(v);
              setReply('');
            }}
          />
          <TextArea
            rows={3}
            label="Extra literal values to hide, one per line"
            value={custom}
            onChange={(v) => {
              setCustom(v);
              setReply('');
            }}
          />
        </div>
        <div>
          <Result text={text} file="sanitized.txt" />
          <p>{replacements.size} unique values masked</p>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer">Restore placeholders in a reply locally</summary>
        <TextArea label="Reply" value={reply} onChange={setReply} />
        {reply && (
          <TextArea
            readOnly
            label="Restored reply (sensitive)"
            value={reply.replace(/\[[A-Z]+_\d+\]/g, (k) => reverse.get(k) ?? k)}
          />
        )}
      </details>
      <button
        className="text-blue-700"
        onClick={() => {
          setSource('');
          setCustom('');
          setReply('');
        }}
      >
        Clear all
      </button>
    </div>
  );
}
