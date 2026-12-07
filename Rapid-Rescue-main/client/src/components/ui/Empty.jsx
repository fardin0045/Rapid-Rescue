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

export function Empty({
  children = 'Nothing here yet. New activity will appear automatically.',
}) {
  return (
    <div className="empty">
      <Inbox size={22} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
