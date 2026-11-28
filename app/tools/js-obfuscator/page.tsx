import type { Metadata } from 'next';
import ObfuscatorEditor from '../../../components/tools/ObfuscatorEditor';

export const metadata: Metadata = {
  title: 'JavaScript Obfuscator - Rename Variables and Compact JS',
  description: 'Paste a JavaScript function, script, or module to shorten variable names and compact the code locally in your browser.',
  alternates: {
    canonical: '/tools/js-obfuscator',
  },
  openGraph: {
    url: 'https://www.developers.do/tools/js-obfuscator',
    title: 'JavaScript Obfuscator',
    description: 'Rename JavaScript variables and compact a function or file directly in your browser.',
    images: [{ url: '/og/tools/js-obfuscator.png', width: 1200, height: 630, alt: 'JavaScript Obfuscator tool preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/tools/js-obfuscator.png'],
  },
};

export default function JSObfuscatorPage() {
  return <ObfuscatorEditor language="JavaScript" />;
}
