import {
  Activity,
  ArrowUpRight,
  HeartPulse,
  MapPin,
  Navigation,
  ShieldPlus,
} from 'lucide-react';
import ambulancePhoto from '../assets/dhaka-ambulance.webp';

const card = 'absolute flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 p-2 text-[var(--rr-forest)] shadow-[0_12px_28px_#1b513725] backdrop-blur-sm sm:gap-3 sm:px-3 sm:py-3';
const icon = 'grid size-8 shrink-0 place-items-center rounded-xl sm:size-10';

function FloatingCard({ className, iconClassName, Icon, title, detail, children }) {
  return (
    <div className={`${card} ${className}`}>
      <span className={`${icon} ${iconClassName}`}><Icon size={19} aria-hidden="true" /></span>
      <span className="min-w-0">
        <strong className="block whitespace-nowrap text-[10px] font-extrabold leading-tight sm:text-xs lg:text-sm">{title}</strong>
        <small className="mt-1 hidden whitespace-nowrap text-[10px] text-[var(--rr-muted)] sm:block lg:text-[11px]">{detail}</small>
      </span>
      {children}
    </div>
  );
}

// Photo and overlays are separate elements, so the hero stays responsive.
// These cards illustrate platform features; they do not claim live dispatch data.
export default function AmbulanceIllustration() {
  return (
    <div className="relative isolate mx-auto aspect-[1.48/1] w-full max-w-[850px] rounded-[28px] shadow-[0_26px_58px_#194b3630] sm:aspect-[1.41/1] sm:rounded-[32px]">
      <div className="absolute -inset-[4%] -z-10 rounded-[40px] bg-[#d0e9cc]/65 blur-3xl" aria-hidden="true" />
      <img
        className="h-full w-full rounded-[inherit] object-cover object-[52%_center]"
        src={ambulancePhoto}
        alt="Ambulance driving on a street in Dhaka, Bangladesh"
        fetchPriority="high"
        decoding="async"
      />
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,#fdfefb22,transparent_27%,transparent_65%,#122c2420)]" aria-hidden="true" />

      <FloatingCard
        className="left-[3%] top-[5%] sm:left-[5%] sm:top-[7%]"
        iconClassName="bg-[#fff0f1] text-[#d22e40]"
        Icon={ShieldPlus}
        title="Emergency help"
        detail="Start with one request"
      />

      <div className="absolute right-[3%] top-[5%] z-10 hidden w-[38%] max-w-[210px] rounded-2xl border border-white/80 bg-white/95 px-2.5 py-2 text-[var(--rr-forest)] shadow-[0_12px_28px_#1b513725] backdrop-blur-sm sm:right-[4%] sm:top-[7%] sm:block sm:w-[34%] sm:px-3 sm:py-3" aria-label="Example of ambulance route tracking">
        <div className="flex items-center justify-between gap-1 text-[9px] font-extrabold sm:text-[11px]">
          <span className="inline-flex items-center gap-1"><HeartPulse size={15} className="text-[#d22e40]" aria-hidden="true" /> <span className="hidden sm:inline">Response</span> route</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </div>
        <svg className="mt-2 h-auto w-full rounded-lg bg-[#f4f8ef]" viewBox="0 0 200 74" aria-hidden="true" focusable="false">
          <path d="M5 19H195M5 52H195M33 0V74M93 0V74M162 0V74" stroke="#e0eeeb" strokeWidth="9" />
          <path d="M5 19H195M5 52H195M33 0V74M93 0V74M162 0V74" stroke="#fff" strokeWidth="5" />
          <path d="M20 60C50 56 50 21 82 37S126 54 140 22S164 21 177 18" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
          <path d="M20 60C50 56 50 21 82 37S126 54 140 22S164 21 177 18" fill="none" stroke="#0c947a" strokeWidth="4" strokeLinecap="round" />
          <circle cx="20" cy="60" r="7" fill="white" stroke="#0c947a" strokeWidth="4" />
          <path d="M177 3c-10 0-17 8-17 17 0 13 17 30 17 30s17-17 17-30c0-9-7-17-17-17Z" fill="#d83440" />
          <path d="M174 13h6v5h5v6h-5v5h-6v-5h-5v-6h5Z" fill="white" />
        </svg>
      </div>

      <FloatingCard
        className="bottom-[5%] right-[4%] sm:bottom-[6%] sm:left-[4%] sm:right-auto"
        iconClassName="bg-[#e7f4e9] text-[#0c6c57]"
        Icon={Activity}
        title="Response updates"
        detail="Know what happens next"
      />

      <FloatingCard
        className="bottom-[4%] right-[4%] max-sm:hidden sm:bottom-[6%]"
        iconClassName="bg-[#f8efd9] text-[#8c6b2e]"
        Icon={MapPin}
        title="Nearby hospitals"
        detail="Find a route to care"
      >
        <Navigation className="ml-1 hidden text-[var(--rr-gold)] lg:inline-block" size={15} aria-hidden="true" />
      </FloatingCard>
    </div>
  );
}
