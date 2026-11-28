import { Engine } from 'php-parser';

const parser = new Engine({ parser: { version: '8.4' }, ast: { withPositions: true } });
const encoder = new TextEncoder();

// Only rename locals in bodies whose tokens access variables directly. A call,
// closure, property lookup, global, or dynamic variable makes the scope ineligible.
const simpleTokens = new Set([
  'T_VARIABLE', 'T_RETURN', 'T_IF', 'T_ELSE', 'T_ELSEIF', 'T_FOREACH', 'T_AS',
  'T_WHILE', 'T_FOR', 'T_ECHO', 'T_LNUMBER', 'T_DNUMBER', 'T_CONSTANT_ENCAPSED_STRING',
  'T_WHITESPACE', 'T_COMMENT', 'T_DOC_COMMENT', 'T_DOUBLE_ARROW', 'T_IS_IDENTICAL',
  'T_IS_EQUAL', 'T_IS_NOT_EQUAL', 'T_IS_NOT_IDENTICAL', 'T_CONCAT_EQUAL', 'T_PLUS_EQUAL',
]);

type Scope = {
  kind?: string;
  body?: { loc?: { start: { offset: number }; end: { offset: number } } };
  arguments?: { name: { name: string } }[];
};

function containsCall(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  return ('kind' in node && node.kind === 'call') || Object.values(node).some(containsCall);
}

function collectNames(node: unknown, source: string, replacements: Map<number, string>) {
  if (!node || typeof node !== 'object') return;
  const scope = node as Scope;
  const loc = scope.body?.loc;
  if ((scope.kind === 'function' || scope.kind === 'method') && loc) {
    const prefix = '<?php ';
    const tokens = parser.tokenGetAll(prefix + source.slice(loc.start.offset, loc.end.offset)).slice(1);
    const simple = tokens.every(token => typeof token === 'string'
      ? /^[{}()[\];,:.+*/%=!?<>&|^-]$/.test(token)
      : simpleTokens.has(token[0]!));
    if (simple && !containsCall(scope.body)) {
      const reserved = new Set(scope.arguments?.map(arg => '$' + arg.name.name));
      const used = new Set(tokens.flatMap(token => Array.isArray(token) && token[0] === 'T_VARIABLE' ? [token[1]] : []));
      let offset = loc.start.offset;
      let index = 0;
      const names = new Map<string, string>();
      for (const token of tokens) {
        const raw = typeof token === 'string' ? token : token[1]!;
        if (Array.isArray(token) && token[0] === 'T_VARIABLE' && /^\$[a-z]/.test(raw)
          && !reserved.has(raw) && !['$this', '$argc', '$argv', '$http_response_header', '$php_errormsg'].includes(raw)) {
          if (!names.has(raw)) {
            let name: string;
            do {
              name = '$v' + (index++).toString(36);
            } while (used.has(name) || reserved.has(name));
            names.set(raw, name);
          }
          replacements.set(offset, names.get(raw)!);
        }
        offset += raw.length;
      }
      return;
    }
  }
  for (const child of Object.values(node)) collectNames(child, source, replacements);
}

export function obfuscatePHP(input: string): string {
  // Try snippet grammar first so an opening tag inside a quoted string stays data.
  let prefix = '<?php ';
  try {
    parser.parseEval(input);
  } catch (error) {
    if (!/<\?(?:php\b|=)/i.test(input)) throw error;
    prefix = '';
  }
  const source = prefix + input;
  const tree = parser.parseCode(source, 'input.php');
  const tokens = parser.tokenGetAll(source);
  if (tokens.some(token => Array.isArray(token) && token[0] === 'T_HALT_COMPILER')) {
    throw new Error('Files containing __halt_compiler() require their original byte offsets.');
  }
  const replacements = new Map<number, string>();
  collectNames(tree, source, replacements);
  let offset = 0;
  return tokens.map(token => {
    const raw = typeof token === 'string' ? token : token[1]!;
    const replacement = replacements.get(offset);
    offset += raw.length;
    if (replacement) return replacement;
    if (prefix && offset === prefix.length) return '';
    if (!Array.isArray(token)) return raw;
    if (token[0] === 'T_CONSTANT_ENCAPSED_STRING' && /^(['"])[^\\\r\n]*\1$/u.test(raw)) {
      const bytes = encoder.encode(raw.slice(1, -1));
      return '"' + Array.from(bytes, byte => '\\x' + byte.toString(16).padStart(2, '0')).join('') + '"';
    }
    if (token[0] === 'T_COMMENT') return raw.replace(/[^\r\n]/g, ' ').replace(/ +/g, ' ');
    return raw;
  }).join('');
}
