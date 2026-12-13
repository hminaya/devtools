import type { Metadata } from 'next';
import UrlParser from '../../../components/tools/UrlParser/UrlParser';

export const metadata: Metadata = {
  title: 'URL Parser & Query String Builder',
  description:
    'Parse URLs into protocol, host, port, path segments, query parameters, and hash fragments. Decode nested redirect URLs and JSON parameters, strip UTM tracking params, and build URLs interactively.',
  alternates: {
    canonical: '/tools/url-parser',
  },
  openGraph: {
    url: 'https://www.developers.do/tools/url-parser',
    title: 'URL Parser & Query String Builder',
    description:
      'Inspect URL components, decode nested OAuth redirect URLs and JSON query params, strip tracking tags, and edit query strings locally in your browser.',
    images: [{ url: '/og/tools/url-parser.png', width: 1200, height: 630, alt: 'URL Parser & Query String Builder tool preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/tools/url-parser.png'],
  },
};

export default function UrlParserPage() {
  return <UrlParser />;
}
