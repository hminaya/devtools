import { obfuscateJS, type JSObfuscationOptions } from '../../../utils/jsObfuscator';

self.onmessage = async (event: MessageEvent<{ input: string; options: JSObfuscationOptions }>) => {
  const { input, options } = event.data;
  self.postMessage(await obfuscateJS(input, options));
};
