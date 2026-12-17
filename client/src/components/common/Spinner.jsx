import { Loader2 } from 'lucide-react';

export function Spinner({ size = 20, label = 'Loading...' }) {
  return (
    <span className="spinner-wrap" role="status" aria-label={label}>
      <Loader2 size={size} className="spin" />
    </span>
  );
}

export function PageLoader({ message = 'Loading workspace...' }) {
  return (
    <div className="page-loader">
      <Spinner size={28} label={message} />
      <p>{message}</p>
    </div>
  );
}

