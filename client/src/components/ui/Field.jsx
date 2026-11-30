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

export function Field({ label, name, type = 'text', ...props }) {
  return (
    <label>
      {label}
      <input name={name} type={type} {...props} />
    </label>
  );
}
