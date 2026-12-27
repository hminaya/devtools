'use client';
import { useState } from 'react';
import { stringify } from 'smol-toml';
import TextArea from '../../shared/TextArea';
import { field, panel, Result } from './shared';
const clients = {
  'Claude Desktop': 'claude_desktop_config.json',
  'Claude Code': '.mcp.json',
  Cursor: 'mcp.json',
  'VS Code': 'mcp.json',
  Codex: 'config.toml',
};
export default function Mcp() {
  const [client, setClient] = useState<keyof typeof clients>('Claude Code');
  const [name, setName] = useState('my-server');
  const [remote, setRemote] = useState(false);
  const [url, setUrl] = useState('');
  const [command, setCommand] = useState('node');
  const [args, setArgs] = useState('/path/to/server.js');
  const [vars, setVars] = useState('');
  const http = remote && client !== 'Claude Desktop';
  const lines = vars.split(/\r?\n/).filter(Boolean);
  const env = Object.fromEntries(
    lines.map((line) => [line.split('=')[0], line.slice(line.indexOf('=') + 1)]),
  );
  let error = '';
  if (!/^[\w-]+$/.test(name)) error = 'Use letters, digits, hyphens or underscores for the server name.';
  else if (http && (!URL.canParse(url) || !/^https?:\/\//i.test(url)))
    error = 'Enter an HTTP or HTTPS endpoint.';
  else if (
    !http &&
    (!command.trim() ||
      lines.some((l) => !/^[_a-z]\w*=/i.test(l)) ||
      Object.keys(env).length !== lines.length)
  )
    error = 'Provide a command and unique NAME=value entries.';
  const config = http
    ? { url }
    : {
        command: command.trim(),
        args: args.split(/\r?\n/).filter(Boolean),
        ...(lines.length ? { env } : {}),
      };
  const typed = client === 'VS Code' || client === 'Claude Code';
  const output = error
    ? ''
    : client === 'Codex'
      ? stringify({ mcp_servers: { [name]: config } })
      : JSON.stringify(
          {
            [client === 'VS Code' ? 'servers' : 'mcpServers']: {
              [name]: { ...(typed ? { type: http ? 'http' : 'stdio' } : {}), ...config },
            },
          },
          null,
          2,
        );
  return (
    <div className="grid md:grid-cols-2 gap-5">
      <div className={panel}>
        <label className="block">
          Client
          <select
            className={field}
            value={client}
            onChange={(e) => setClient(e.target.value as keyof typeof clients)}
          >
            {Object.keys(clients).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block">
          Server name
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block">
          Transport
          <select
            className={field}
            disabled={client === 'Claude Desktop'}
            value={http ? 'http' : 'stdio'}
            onChange={(e) => setRemote(e.target.value === 'http')}
          >
            <option value="stdio">Local (stdio)</option>
            <option value="http">Streamable HTTP</option>
          </select>
        </label>
        {http ? (
          <label className="block">
            Endpoint
            <input className={field} value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
        ) : (
          <>
            <label className="block">
              Executable
              <input className={field} value={command} onChange={(e) => setCommand(e.target.value)} />
            </label>
            <TextArea rows={3} label="Arguments, one per line" value={args} onChange={setArgs} />
            <TextArea
              rows={3}
              label="Environment, one NAME=value per line"
              value={vars}
              onChange={setVars}
            />
          </>
        )}
      </div>
      <div className="space-y-4">
        {error ? <p role="alert">{error}</p> : <Result text={output} file={clients[client]} />}
        <p className="text-sm">
          Merge into your existing configuration. Values appear in plain text. Only use trusted servers.
          This generator never executes commands or contacts the endpoint.
        </p>
      </div>
    </div>
  );
}
