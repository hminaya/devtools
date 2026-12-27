import type { Metadata } from 'next';
import ToolLayout from '../../../components/tools/ToolLayout';
import Sanitizer from '../../../components/tools/AI/Sanitizer';
import { TOOLS } from '../../../config/tools';

const { name, description, route } = TOOLS.find((tool) => tool.id === 'ai-prompt-sanitizer')!;
const images = ['/og/tools/ai-prompt-sanitizer.png'];

export const metadata: Metadata = {
  title: name,
  description,
  alternates: { canonical: route },
  openGraph: { title: name, description, url: 'https://www.developers.do' + route, images },
  twitter: { card: 'summary_large_image', images },
};

export default function Page() {
  return (
    <ToolLayout title={name} description={description} fullWidth>
      <Sanitizer />
    </ToolLayout>
  );
}
