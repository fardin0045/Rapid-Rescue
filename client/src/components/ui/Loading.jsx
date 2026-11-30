import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Inbox,
  LoaderCircle,
  RotateCw,
} from 'lucide-react';
import { labels, api, refresh } from '../../lib';
import { Spinner } from './Spinner';

export function Loading({ label = 'Loading current information…' }) {
  return (
    <div className="empty" role="status" aria-live="polite">
      <Spinner size={20} /> {label}
    </div>
  );
}
