# .env Validator & Diff

> Validate .env syntax, catch duplicates and leaked secrets, generate .env.example, diff two environments, and export to JSON, YAML, Docker Compose, or Kubernetes Secrets

Live tool: https://www.developers.do/tools/env-validator
Category: Security

Free and browser-based: input data is processed locally on the user device and is not uploaded to a server.

## Overview

Validate dotenv (.env) files for syntax errors, duplicate keys, unquoted spaces, unresolved variable references, and leaked credentials without ever sending secrets off your device. Generate clean .env.example templates while preserving section comments and non-secret defaults, compare two .env files side-by-side to catch missing keys between local and production, and convert .env files into JSON, YAML, Docker Compose environment blocks, Kubernetes Secret manifests, or POSIX shell export scripts.

## How to use

1. Paste your .env file contents, load a local .env file from disk, or pick one of the built-in samples.
2. Review diagnostics in Validate & Inspect to fix syntax errors, duplicate keys, quoting issues, or exposed credentials.
3. Switch to .env.example & Export to generate a sanitized .env.example template or export to JSON, YAML, Docker Compose, Kubernetes Secrets, or shell exports.
4. Switch to Diff Two .env Files to compare staging, local, and production configurations and copy any missing keys.

## Important details

### Dotenv syntax & secret checks

The parser checks variable names against POSIX identifier rules, catches missing "=" delimiters, flags unclosed quotes and unquoted spaces or "#" characters, detects duplicate keys where later lines silently override earlier ones, and warns when values match common secret patterns (AWS keys, GitHub tokens, Stripe keys, private keys, JWTs, or database URLs with credentials).

### Smart .env.example generation

Generate shareable .env.example templates using empty values (KEY=), contextual placeholders (such as database connection string examples), or type hints (<number>, <true|false>). You can preserve comments and safe non-secret defaults like PORT or NODE_ENV while stripping sensitive values.

### 100% browser-only privacy

Environment files contain production database passwords, API tokens, and signing secrets. All parsing, diffing, base64 encoding for Kubernetes Secrets, and file exports run strictly in browser memory with zero network uploads.

## Frequently asked questions

### Are my .env secrets uploaded or logged anywhere?

No. All validation, diffing, and export formatting run locally in your browser. Nothing is transmitted to any server.

### How are duplicate keys handled?

Matching standard dotenv behavior, the validator flags every duplicate key with the line number it overrides and uses the last definition when exporting or diffing.

### What is the difference between K8s Secret export and YAML export?

YAML export produces a flat key-value mapping, while K8s Secret export generates a full v1 Secret manifest with UTF-8 Base64-encoded values under the data field and optional secret redaction.

## References

- [dotenv documentation](https://dotenvx.com/docs/env-file)
- [Kubernetes Secrets](https://kubernetes.io/docs/concepts/configuration/secret/)


## Related tools

- [Secrets Scanner](https://www.developers.do/tools/secrets-scanner): Scan text, logs, or configs for leaked keys and tokens
- [JWT Decoder](https://www.developers.do/tools/jwt-decoder): Decode and inspect JWT tokens
- [MD5 Hash](https://www.developers.do/tools/md5-generator): Generate MD5 hashes from text
- [SHA-1 Hash](https://www.developers.do/tools/sha1-generator): Generate SHA-1 hashes from text
- [SHA-256/384/512 Hash](https://www.developers.do/tools/sha256-generator): Generate secure SHA-256, SHA-384, or SHA-512 hashes from text
