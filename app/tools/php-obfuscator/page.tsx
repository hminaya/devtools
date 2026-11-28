import type { Metadata } from 'next';
import ObfuscatorEditor from '../../../components/tools/ObfuscatorEditor';

export const metadata: Metadata = {
  title: 'PHP Obfuscator - Rename Locals and Encode Strings',
  description: 'Paste a PHP function, script, or template to shorten local names and encode plain strings locally in your browser.',
  alternates: {
    canonical: '/tools/php-obfuscator',
  },
  openGraph: {
    url: 'https://www.developers.do/tools/php-obfuscator',
    title: 'PHP Obfuscator',
    description: 'Obfuscate PHP source directly in your browser.',
    images: [{ url: '/og/tools/php-obfuscator.png', width: 1200, height: 630, alt: 'PHP Obfuscator tool preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/tools/php-obfuscator.png'],
  },
};

export default function PHPObfuscatorPage() {
  return <ObfuscatorEditor language="PHP" />;
}
