import type { Metadata } from 'next';
import ToolLayout from '../../../components/tools/ToolLayout';
import Project from '../../../components/tools/AI/Project';
import { TOOLS } from '../../../config/tools';

const { name, description, route } = TOOLS.find((tool) => tool.id === 'codebase-to-prompt')!;
const images = ['/og/tools/codebase-to-prompt.png'];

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
      <Project />
    </ToolLayout>
  );
}
