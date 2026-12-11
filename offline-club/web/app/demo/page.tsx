import type { Metadata } from 'next';
import DemoFeed from './DemoFeed';

export const metadata: Metadata = {
  title: 'Demo: ce vede Ana azi · Offline Club',
  description: 'Cele 10 sugestii zilnice ale Anei, calculate cu algoritmul real pe date demo.',
};

export default function DemoPage() {
  return <DemoFeed />;
}
