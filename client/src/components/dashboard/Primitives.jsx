import { AlertCircle, ArrowRight, Inbox, RefreshCw } from 'lucide-react';

export const palette = {
  forest: '#143C34', emerald: '#087967', gold: '#B08A46', text: '#17332E', muted: '#657873',
};
export const primaryButton = '!inline-flex !items-center !justify-center !gap-2 !min-h-11 !rounded-xl !border !border-[#0B7461] !bg-[#0B7461] !px-5 !py-2.5 !font-bold !text-white hover:!bg-[#095947] focus-visible:!outline-[#D2A95B] disabled:!opacity-50';
export const outlineButton = '!inline-flex !items-center !justify-center !gap-2 !min-h-11 !rounded-xl !border !border-[#D9E4DC] !bg-white !px-4 !py-2.5 !font-semibold !text-[#214A40] hover:!bg-[#F0F8F3]';
export const fieldClass = '!w-full !min-h-11 !rounded-xl !border !border-[#D9E4DC] !bg-white !px-3.5 !py-2.5 !text-sm !text-[#193A34] focus:!border-[#087967]';
export const tableWrap = 'overflow-x-auto rounded-2xl border border-[#E2EBE5]';
export const tableClass = 'rr-data-table w-full min-w-[620px] border-collapse text-left text-sm';

export function WorkTitle({ eyebrow, title, subtitle, action, tag }) {
  return <div className="mb-6 flex flex-wrap items-start justify-between gap-4 sm:mb-7">
    <div className="max-w-3xl">
      <p className="!mb-2 !text-[11px] !font-extrabold !tracking-[0.15em] !text-[#0A8370]">{eyebrow}</p>
      <h1 className="!mb-2 !text-[clamp(1.6rem,2.4vw,2.2rem)] !font-extrabold !leading-tight !tracking-tight !text-[#173A31]">{title}</h1>
      {subtitle && <p className="!mb-0 !text-sm !leading-relaxed !text-[#667B75] sm:!text-base">{subtitle}</p>}
    </div>
    {(tag || action) && <div className="flex flex-wrap items-center gap-2">{tag}{action}</div>}
  </div>;
}
export function Surface({ children, className = '', as: Component = 'section', ...rest }) {
  return <Component className={`rounded-[22px] border border-[#E1EAE3] bg-white p-4 shadow-[0_7px_24px_rgba(18,55,43,.045)] sm:p-5 xl:p-6 ${className}`} {...rest}>{children}</Component>;
}
export function SurfaceHeader({ icon: Icon, title, subtitle, action, color = '#087967' }) {
  return <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div className="flex min-w-0 items-start gap-3">
      {Icon && <span className="inline-grid size-10 shrink-0 place-items-center rounded-[13px] bg-[#E8F5EE]" style={{color}}><Icon size={20}/></span>}
      <div><h2 className="!mb-1 !text-lg !font-extrabold !text-[#193A34]">{title}</h2>{subtitle && <p className="!mb-0 !text-sm !leading-relaxed !text-[#71817B]">{subtitle}</p>}</div>
    </div>
    {action}
  </div>;
}
export function StatePill({ value, type, dot = true }) {
  const v = String(value ?? 'unknown').replaceAll('_', ' ').toLowerCase();
  const tone = type || (['approved','available','ready','completed','online','en route','en-route'].includes(v) ? 'good' :
    ['cancelled','unfulfilled','suspended','maintenance','rejected'].includes(v) ? 'bad' :
    ['pending','searching','offered','arrived','transporting'].includes(v) ? 'warn' : 'neutral');
  const colors = {
    good: 'border-[#CFEADF] bg-[#E7F8F0] text-[#086C4E]',
    warn: 'border-[#F1E2BE] bg-[#FFF8E5] text-[#8A6826]',
    bad: 'border-[#F4D4D6] bg-[#FFF0F0] text-[#B12A35]',
    neutral: 'border-[#DFE9E4] bg-[#F2F6F3] text-[#536B62]',
  };
  return <span className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold capitalize tracking-wide ${colors[tone]}`}>
    {dot && <span className="size-1.5 shrink-0 rounded-full bg-current"/>}{v}
  </span>;
}
export function MetricCard({ title, value, icon: Icon, hint, accent = 'green' }) {
  return <Surface className="!p-4 sm:!p-5">
    <div className="flex items-start justify-between gap-3">
      <span className="!text-sm !font-semibold !text-[#6A8076]">{title}</span>
      {Icon && <span className={`grid size-10 shrink-0 place-items-center rounded-[14px] ${accent === 'gold' ? 'bg-[#FAF1DA] text-[#B28A45]' : 'bg-[#E6F5EC] text-[#087967]'}`}><Icon size={21}/></span>}
    </div>
    <strong className="mt-1 block text-[30px] leading-none tracking-tight text-[#173A31] sm:text-4xl">{value ?? '—'}</strong>
    {hint && <p className="!mb-0 !mt-2 !text-xs !text-[#788B80]">{hint}</p>}
  </Surface>;
}
export function BlankState({ icon: Icon = Inbox, title, text, action }) {
  return <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8E5DC] bg-[#FAFCFA] px-5 py-12 text-center">
    <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#E7F5EC] text-[#0A7868]"><Icon size={26}/></span>
    <h3 className="!mb-2 !text-lg !font-bold !text-[#193A34]">{title}</h3>
    {text && <p className="!mb-4 max-w-md !text-sm !leading-relaxed !text-[#71857C]">{text}</p>}
    {action}
  </div>;
}
export function Feedback({ error, success, onRetry }) {
  return <div aria-live="polite" className="space-y-3">
    {error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800" role="alert"><span className="flex items-center gap-2"><AlertCircle size={18}/>{error}</span>{onRetry && <button className={outlineButton} onClick={onRetry}><RefreshCw size={14}/>Retry</button>}</div>}
    {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-800" role="status">{success}</div>}
  </div>;
}
export function TextLink({ to, children }) {
  return <a href={to} className="!inline-flex !items-center !gap-1 !text-sm !font-bold !text-[#087967] hover:!text-[#07513F]">{children}<ArrowRight size={15}/></a>;
}
