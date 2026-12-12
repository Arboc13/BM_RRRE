import type { Metadata } from 'next';
import DemoV3 from './DemoV3';

export const metadata: Metadata = {
  title: 'Demo v3 · Offline Club',
  description: 'Feed-ul lui Andrei: 5 activități pe zi, create din obiceiurile de pe telefon.',
};

export default function Demo3Page() {
  return <DemoV3 />;
}
