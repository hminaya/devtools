# PHP Obfuscator

> Shorten local variable names and encode plain strings in PHP snippets, scripts, and templates

Live tool: https://www.developers.do/tools/php-obfuscator
Category: Obfuscation

Free and browser-based: input data is processed locally on the user device and is not uploaded to a server.

## Overview

Obfuscate a PHP snippet, script, or mixed HTML/PHP template in your browser. A worker parses the source, shortens eligible local variables, encodes plain quoted strings as hexadecimal byte escapes, and strips ordinary comments.

## How to use

1. Paste PHP source, open a local file, or load the three-file ticket booking example. Select an example file to explore the entry point, pricing functions, or confirmation template.
2. Select Obfuscate to transform the source and review any parser error.
3. Copy the output or download the transformed file.

## Important details

### Which variables are renamed?

Renaming applies to simple function and method bodies with direct variable access. Parameters keep their names for named arguments. Functions with calls, closures, global declarations, or dynamic variable access retain their variable names.

### Which strings are encoded?

Plain, single-line quoted strings are rewritten using UTF-8 byte escapes. Interpolated strings, existing escape sequences, and heredocs keep their spelling. PHPDoc comments and template HTML are preserved.

## Frequently asked questions

### Do I need to include an opening PHP tag?

A pasted function can omit the opening tag. For scripts and mixed HTML/PHP templates, include the tags as they appear in the file.


## Related tools

- [JavaScript Obfuscator](https://www.developers.do/tools/js-obfuscator): Rename JavaScript variables and compact a function, script, or module locally in your browser
