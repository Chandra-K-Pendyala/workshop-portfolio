import { ArrowRight } from 'lucide-react';
import { Link } from '@/router';

export function NotFound() {
  return (
    <div className="wrap not-found">
      <span className="eyebrow">404 · Not found</span>
      <h1 className="display display--md">This page didn’t ship.</h1>
      <p className="lede">The address may be old or mistyped. Everything else is one click away.</p>
      <Link to="/" className="btn btn--primary btn--lg">
        Back to the home page <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </div>
  );
}
