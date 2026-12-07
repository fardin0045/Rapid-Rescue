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
import { ErrorBox } from './ErrorBox';

export function Action({
  path,
  body,
  method = 'POST',
  children,
  className = '',
  onDone,
  disabled = false,
  confirm,
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled || busy}
        aria-busy={busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;

          setBusy(true);
          setError('');

          try {
            const result = await api(path, { method, body });
            refresh();
            onDone?.(result);
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? (
          <>
            <Spinner size={15} /> Working…
          </>
        ) : (
          children
        )}
      </button>
      <ErrorBox message={error} />
    </>
  );
}
