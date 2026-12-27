import type { Metadata } from 'next';
import ToolLayout from '../../../components/tools/ToolLayout';
import Cost from '../../../components/tools/AI/Cost';
import { TOOLS } from '../../../config/tools';

const { name, description, route } = TOOLS.find((tool) => tool.id === 'llm-cost-calculator')!;
const images = ['/og/tools/llm-cost-calculator.png'];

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
      <Cost />
    </ToolLayout>
  );
}
