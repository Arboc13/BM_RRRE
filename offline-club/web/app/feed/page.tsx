import type { Metadata } from 'next';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import FeedView from './FeedView';

export const metadata: Metadata = {
  title: 'Sugestiile de azi · Offline Club',
};

export default function FeedPage() {
  return (
    <RequireAuth>
      <FeedView />
    </RequireAuth>
  );
}
