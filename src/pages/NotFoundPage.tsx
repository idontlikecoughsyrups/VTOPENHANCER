import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState } from '@/components/common/ui';
export function NotFoundPage() {
  return <Card><EmptyState icon={Compass} title="Page not found" action={<Link to="/" className="btn-primary">Go to dashboard</Link>} /></Card>;
}
