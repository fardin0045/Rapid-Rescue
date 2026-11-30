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

export function Spinner({ size = 18 }) {
  return <LoaderCircle size={size} className="spin" aria-hidden="true" />;
}
