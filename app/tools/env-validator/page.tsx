import type { Metadata } from 'next';
import EnvValidator from '../../../components/tools/EnvValidator/EnvValidator';

export const metadata: Metadata = {
  title: '.env Validator, Diff & .env.example Generator',
  description:
    'Validate .env syntax, detect duplicate keys and leaked secrets, generate .env.example templates, diff two environments, and convert .env to JSON, YAML, Docker Compose, or Kubernetes Secrets locally in your browser.',
  alternates: {
    canonical: '/tools/env-validator',
  },
  openGraph: {
    url: 'https://www.developers.do/tools/env-validator',
    title: '.env Validator, Diff & .env.example Generator',
    description:
      'Lint .env files, catch duplicate keys and secrets, generate .env.example, diff two environments, and export to JSON, YAML, Docker Compose, or Kubernetes Secrets. 100% client-side.',
    images: [{ url: '/og/tools/env-validator.png', width: 1200, height: 630, alt: '.env Validator & Diff tool preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/tools/env-validator.png'],
  },
};

export default function EnvValidatorPage() {
  return <EnvValidator />;
}
