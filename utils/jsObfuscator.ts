import { parse, parseExpressionAt } from 'acorn';
import { minify } from 'terser';

export type JSObfuscationResult = { output: string } | { error: string };

export interface JSObfuscationOptions {
  renameTopLevel: boolean;
  renameFunctions: boolean;
}

const scriptOptions = { ecmaVersion: 'latest', sourceType: 'script' } as const;

function prepareSource(input: string) {
  try {
    parse(input, scriptOptions);
    return { source: input, module: false };
  } catch (scriptError) {
    try {
      parse(input, { ...scriptOptions, sourceType: 'module' });
      return { source: input, module: true };
    } catch (moduleError) {
      // An anonymous function pasted on its own needs expression context.
      try {
        const expression = parseExpressionAt(input, 0, scriptOptions);
        if (expression.type === 'FunctionExpression') {
          const end = expression.end;
          const source = `(${input.slice(0, end)})${input.slice(end)}`;
          if (parse(source, scriptOptions).body.length === 1) {
            return { source, module: false };
          }
        }
      } catch {
        // Report the error from the original source so positions stay accurate.
      }

      // For imports and exports, parsing as a module usually reaches the real error.
      if (scriptError instanceof SyntaxError && /sourceType: module/.test(scriptError.message)) {
        throw moduleError;
      }
      throw scriptError;
    }
  }
}

export async function obfuscateJS(input: string, options: JSObfuscationOptions): Promise<JSObfuscationResult> {
  try {
    const { source, module } = prepareSource(input);
    const parseOptions = { module, shebang: true };
    const { code } = await minify(source, {
      parse: parseOptions,
      compress: false,
      mangle: {
        toplevel: options.renameTopLevel,
        keep_fnames: !options.renameFunctions,
        keep_classnames: true,
      },
      format: { comments: 'some', inline_script: false },
    });
    return { output: code ?? '' };
  } catch (error) {
    if (error instanceof SyntaxError) {
      const position = 'line' in error && 'col' in error && typeof error.col === 'number'
        ? ` (line ${error.line}, column ${error.col + 1})`
        : '';
      return { error: `${error.message}${position}` };
    }
    return { error: 'Unable to obfuscate this JavaScript.' };
  }
}
