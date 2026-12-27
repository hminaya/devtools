import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';
export function tokens(text: string) {
  return countTokens(text, { disallowedSpecial: new Set<string>() });
}
