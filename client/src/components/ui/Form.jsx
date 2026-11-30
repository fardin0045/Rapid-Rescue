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

export function Form({
  onSubmit,
  children,
  submit = 'Save changes',
  className = '',
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);

  return (
    <form
      className={`form ${className}`}
      aria-busy={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        setDone(false);

        try {
          await onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
          refresh();
          setDone(true);
        } catch (err) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <ErrorBox message={error} />
      <div className="form-footer">
        <button className="primary" disabled={busy}>
          {busy ? <Spinner size={16} /> : null}
          {busy ? 'Saving…' : submit}
          {!busy && <ArrowUpRight size={16} aria-hidden="true" />}
        </button>

        {done && (
          <span role="status" className="success-text">
            <CheckCircle2 size={15} aria-hidden="true" /> Saved successfully
          </span>
        )}
      </div>
    </form>
  );
}
