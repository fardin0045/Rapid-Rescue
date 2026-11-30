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

export function ErrorBox({ message, onRetry }) {
  return message ? (
    <div className="error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="error-retry" onClick={onRetry}>
          <RotateCw size={14} aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  ) : null;
}
