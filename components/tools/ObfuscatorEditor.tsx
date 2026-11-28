'use client';

import { useEffect, useRef, useState } from 'react';
import ToolLayout from './ToolLayout';
import Button from '../shared/Button';
import CopyButton from '../shared/CopyButton';
import TextArea from '../shared/TextArea';
import type { JSObfuscationOptions, JSObfuscationResult } from '../../utils/jsObfuscator';
import { EXAMPLE_FILES } from './JSObfuscator/examples';
import { PHP_EXAMPLE_FILES } from './PHPObfuscator/example';

export default function ObfuscatorEditor({ language }: { language: 'JavaScript' | 'PHP' }) {
  const isPHP = language === 'PHP';
  const examples: Record<string, string> = isPHP ? PHP_EXAMPLE_FILES : EXAMPLE_FILES;
  const extension = isPHP ? 'php' : 'js';
  const [input, setInput] = useState('');
  const [fileName, setFileName] = useState('');
  const filePicker = useRef<HTMLInputElement>(null);
  const readerRef = useRef<FileReader | null>(null);
  const [exampleFile, setExampleFile] = useState<string | null>(null);
  const [renameTopLevel, setRenameTopLevel] = useState(true);
  const [renameFunctions, setRenameFunctions] = useState(true);
  const [result, setResult] = useState<JSObfuscationResult | null>(null);
  const [running, setRunning] = useState(false);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => {
    workerRef.current?.terminate();
    readerRef.current?.abort();
  }, []);

  const resetResult = () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setRunning(false);
    setResult(null);
  };

  const updateInput = (value: string) => {
    readerRef.current?.abort();
    readerRef.current = null;
    resetResult();
    setInput(value);
  };

  const loadExample = (file: string) => {
    setFileName('');
    setExampleFile(file);
    updateInput(examples[file] ?? '');
  };

  const clearInput = () => {
    setFileName('');
    setExampleFile(null);
    updateInput('');
  };

  const openFile = (file: File) => {
    readerRef.current?.abort();
    resetResult();
    const reader = new FileReader();
    readerRef.current = reader;
    reader.onload = () => {
      if (readerRef.current !== reader) return;
      setFileName(file.name);
      setExampleFile(null);
      updateInput(String(reader.result));
    };
    reader.onerror = () => {
      if (readerRef.current === reader) {
        setResult({ error: 'Unable to read the selected file.' });
      }
    };
    reader.readAsText(file);
  };

  const obfuscate = () => {
    resetResult();
    setRunning(true);

    try {
      const worker = isPHP
        ? new Worker(new URL('./PHPObfuscator/obfuscator.worker.ts', import.meta.url))
        : new Worker(new URL('./JSObfuscator/obfuscator.worker.ts', import.meta.url));
      workerRef.current = worker;
      const finish = (nextResult: JSObfuscationResult) => {
        if (workerRef.current !== worker) return;
        worker.terminate();
        workerRef.current = null;
        setResult(nextResult);
        setRunning(false);
      };
      worker.onmessage = (event: MessageEvent<JSObfuscationResult>) => finish(event.data);
      worker.onerror = () => finish({ error: 'Unable to load the obfuscator. Try again.' });
      const options: JSObfuscationOptions = { renameTopLevel, renameFunctions };
      worker.postMessage(isPHP ? input : { input, options });
    } catch {
      resetResult();
      setResult({ error: 'Unable to start the obfuscator. Try again.' });
    }
  };

  const output = result && 'output' in result ? result.output : '';
  const error = result && 'error' in result ? result.error : '';

  const download = () => {
    const url = URL.createObjectURL(new Blob([output], { type: isPHP ? 'text/plain;charset=utf-8' : 'text/javascript;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || exampleFile || `obfuscated.${extension}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout
      title={`${language} Obfuscator`}
      description={isPHP
        ? 'Shorten eligible local variables and encode plain string literals in PHP snippets, scripts, and templates.'
        : 'Shorten JavaScript variable and function names and compact the code directly in your browser.'}
      fullWidth
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button label="Obfuscate" onClick={obfuscate} disabled={running || !input.trim()} />
          <input
            hidden
            ref={filePicker}
            type="file"
            accept={isPHP ? '.php,.phtml,.inc' : '.js,.mjs,.cjs,text/javascript,application/javascript'}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) openFile(file);
            }}
          />
          <Button label="Open file" onClick={() => filePicker.current?.click()} variant="secondary" />
          <Button label="Load example" onClick={() => loadExample(exampleFile ?? (isPHP ? 'index.php' : 'app.js'))} variant="secondary" />
          <Button label="Clear" onClick={clearInput} variant="secondary" disabled={!input && !exampleFile && !fileName && !result} />
        </div>

        {exampleFile && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              Example file
              <select
                value={exampleFile}
                onChange={(event) => loadExample(event.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                {Object.keys(examples).map((file) => <option key={file}>{file}</option>)}
              </select>
            </label>
            <p className="text-sm text-slate-500">Obfuscate one example file at a time.</p>
          </div>
        )}

        {!isPHP && <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-1">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={renameFunctions}
                onChange={(event) => {
                  resetResult();
                  setRenameFunctions(event.target.checked);
                }}
                aria-describedby="js-obfuscator-function-help"
              />
              Rename function names
            </label>
            <p id="js-obfuscator-function-help" className="text-sm text-slate-500">
              Enable both options to rename top-level functions.
            </p>
          </div>
          <div className="space-y-1">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={renameTopLevel}
                onChange={(event) => {
                  resetResult();
                  setRenameTopLevel(event.target.checked);
                }}
                aria-describedby="js-obfuscator-top-level-help"
              />
              Rename top-level names
            </label>
            <p id="js-obfuscator-top-level-help" className="text-sm text-slate-500">
              Turn this off if other scripts use the file’s global names.
            </p>
          </div>
        </div>}

        <div className="grid gap-4 lg:grid-cols-2" aria-busy={running}>
          <TextArea
            value={input}
            onChange={updateInput}
            label={fileName ? `Input ${language} · ${fileName}` : `Input ${language}`}
            placeholder={`Paste a ${language} function or an entire file`}
            rows={16}
          />
          <div className="space-y-2">
            <TextArea
              value={output}
              label={`Obfuscated ${language}`}
              placeholder="Obfuscated code appears here"
              rows={16}
              readOnly
            />
            {output && (
              <div className="flex flex-wrap gap-2">
                <CopyButton text={output} label="Copy output" />
                <Button label="Download file" onClick={download} variant="secondary" />
              </div>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <p role="status" className="text-sm text-slate-600 empty:hidden">
          {running ? `Obfuscating ${language}…` : result && 'output' in result
            ? output ? `Obfuscated ${language} is ready to copy.` : 'The input produced no output.'
            : ''}
        </p>
      </div>
    </ToolLayout>
  );
}
