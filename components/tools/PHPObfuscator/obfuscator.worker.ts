import { obfuscatePHP } from '../../../utils/phpObfuscator';

self.onmessage = (event: MessageEvent<string>) => {
  try {
    self.postMessage({ output: obfuscatePHP(event.data) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to parse this PHP source.' });
  }
};
