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

export function Status({ value }) {
  return (
    <span
      className={`badge ${['COMPLETED', 'available', 'approved', 'ready'].includes(value) ? 'good' : ['UNFULFILLED', 'CANCELLED', 'suspended', 'maintenance'].includes(value) ? 'bad' : ''}`}
    >
      {labels[value] || value?.replaceAll('_', ' ')}
    </span>
  );
}
