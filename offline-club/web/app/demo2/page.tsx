import type { Metadata } from 'next';
import DemoV2 from './DemoV2';

export const metadata: Metadata = {
  title: 'Demo v2: activități în loc de oameni · Offline Club',
  description: 'Feed de activități reale pentru Ana, plus hamsterul care crește doar din ce faci offline.',
};

export default function Demo2Page() {
  return <DemoV2 />;
}
