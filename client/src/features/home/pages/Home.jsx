import { Link } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  ArrowRight,
  BellRing,
  Building2,
  HeartPulse,
  Layers3,
  MapPin,
  Navigation,
  Phone,
  Play,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';

import AmbulanceIllustration from '../components/AmbulanceIllustration';
import stepSos from '../assets/step-sos.webp';
import stepLocation from '../assets/step-location.webp';
import stepTracking from '../assets/step-tracking.webp';
import featureRequest from '../assets/feature-request.webp';
import featureLocation from '../assets/feature-location.webp';
import featureHospital from '../assets/feature-hospital.webp';
import featureTracking from '../assets/feature-tracking.webp';
import audiencePatient from '../assets/audience-patient.webp';
import audienceDriver from '../assets/audience-driver.webp';
import audienceTeam from '../assets/audience-team.webp';
import '../home.css';

const steps = [
  {
    title: 'Tap SOS',
    description: 'Ask for an ambulance with one tap.',
    image: stepSos,
    Icon: BellRing,
  },
  {
    title: 'Share your location',
    description: 'Choose where you need help on the map.',
    image: stepLocation,
    Icon: MapPin,
  },
  {
    title: 'Track the ambulance',
    description: 'Follow the ambulance and see response updates.',
    image: stepTracking,
    Icon: Navigation,
  },
];

const features = [
  {
    title: 'One-tap request',
    description: 'A quick way to ask for an ambulance.',
    image: featureRequest,
    Icon: Zap,
  },
  {
    title: 'Your location',
    description: 'Share your location or choose a place on a map.',
    image: featureLocation,
    Icon: MapPin,
  },
  {
    title: 'Nearby hospitals',
    description: 'Find a nearby hospital and the route to get there.',
    image: featureHospital,
    Icon: Building2,
  },
  {
    title: 'Response tracking',
    description: 'See where help is and follow each update.',
    image: featureTracking,
    Icon: Activity,
  },
];

const people = [
  {
    title: 'People who need help',
    description: 'Request an ambulance and follow the response.',
    image: audiencePatient,
    Icon: Users,
  },
  {
    title: 'Ambulance drivers',
    description: 'Receive requests, find routes, and reach people faster.',
    image: audienceDriver,
    Icon: Ambulance,
  },
  {
    title: 'Ambulance teams',
    description: 'Manage drivers, vehicles, and emergency requests.',
    image: audienceTeam,
    Icon: ShieldCheck,
  },
];

// Reusable Tailwind-only components for the landing page.
const container = 'mx-auto w-full max-w-[1440px] px-4 sm:px-8 xl:px-12';
const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rr-gold';
const card =
  'min-w-0 overflow-hidden rounded-[22px] border border-[var(--rr-edge)] bg-white shadow-[0_12px_28px_#245c3d13] transition duration-200 hover:-translate-y-1 hover:border-[#d5c296] hover:shadow-[0_17px_38px_#164f331c] motion-reduce:transform-none motion-reduce:transition-none';

function HomeBrand() {
  return (
    <Link
      to="/"
      className={`inline-flex shrink-0 items-center gap-2.5 text-[var(--rr-forest)] no-underline hover:no-underline ${focus}`}
      aria-label="RapidRescue home"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--rr-emerald)] text-white! sm:size-[52px]">
        <Ambulance size={26} aria-hidden="true" strokeWidth={2.3} />
      </span>
      <span className="block whitespace-nowrap text-[20px] font-extrabold leading-[1.05] tracking-[-1px] min-[390px]:text-[23px] sm:text-[29px]">
        Rapid<span className="font-normal">Rescue</span>
        <span className="mt-1 block text-[8px] font-semibold tracking-[1.7px] text-[var(--rr-muted)] sm:text-[10px]">
          EMERGENCY RESPONSE
        </span>
      </span>
    </Link>
  );
}

function SectionHeading({ eyebrow, title, emphasis, description, Icon, id }) {
  return (
    <div className="mb-5 max-w-[900px] md:mb-6">
      <p className="mb-0 inline-flex items-center gap-2 rounded-full border border-[#e0c992] bg-[#f7eed8] px-3.5 py-2 text-[11px] font-extrabold tracking-[1.1px] text-[#745924] sm:text-xs">
        <Icon size={16} aria-hidden="true" />
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mb-0 mt-2 text-[clamp(31px,3.9vw,56px)] font-extrabold leading-[1.14] tracking-[-1.7px] text-[var(--rr-forest)]"
      >
        {title} <span className="text-[var(--rr-gold)]">{emphasis}</span>
      </h2>
      <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--rr-muted)] sm:text-[17px]">
        {description}
      </p>
    </div>
  );
}

function CardHeading({ Icon, children, gold = false }) {
  return (
    <h3 className="mb-0 flex items-start gap-1.5 text-[14px] font-extrabold leading-snug text-[var(--rr-forest)] sm:gap-2 sm:text-[19px]">
      <Icon
        size={19}
        aria-hidden="true"
        className={`mt-0.5 shrink-0 ${gold ? 'text-[var(--rr-gold)]' : 'text-[var(--rr-emerald)]'}`}
      />
      {children}
    </h3>
  );
}

export default function HomePage({ user }) {
  const requestPath =
    user?.role === 'reporter'
      ? '/reporter'
      : user
        ? `/${user.role}`
        : '/login?role=reporter';

  return (
    <div className="rr-home min-h-screen overflow-x-clip bg-[var(--rr-ivory)] text-[var(--rr-forest)]">
      <header
        className={`${container} flex min-h-[80px] items-center justify-between gap-3 py-4 lg:min-h-[104px]`}
      >
        <HomeBrand />
        <nav
          className="flex items-center gap-2 sm:gap-4 xl:gap-7"
          aria-label="Main navigation"
        >
          <a
            href="#how-it-works"
            className={`hidden text-[13px] font-bold text-[var(--rr-forest)] hover:text-[var(--rr-emerald)] hover:no-underline lg:inline ${focus}`}
          >
            How it works
          </a>
          <a
            href="#features"
            className={`hidden text-[13px] font-bold text-[var(--rr-forest)] hover:text-[var(--rr-emerald)] hover:no-underline lg:inline ${focus}`}
          >
            Our services
          </a>
          <a
            href="#safety"
            className={`hidden text-[13px] font-bold text-[var(--rr-forest)] hover:text-[var(--rr-emerald)] hover:no-underline xl:inline ${focus}`}
          >
            Safety
          </a>
          <a
            href="#who-we-help"
            className={`hidden text-[13px] font-bold text-[var(--rr-forest)] hover:text-[var(--rr-emerald)] hover:no-underline xl:inline ${focus}`}
          >
            Who we help
          </a>
          {user ? (
            <Link
              to={`/${user.role}`}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#ba9b5c] bg-[var(--rr-emerald)] px-3 text-xs font-bold text-white! shadow-sm hover:bg-[var(--rr-emerald-dark)] hover:text-white! hover:no-underline sm:min-h-11 sm:gap-2 sm:px-5 sm:text-sm ${focus}`}
            >
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">My dashboard</span>{' '}
              <ArrowRight
                className="hidden sm:inline-block"
                size={17}
                aria-hidden="true"
              />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`rounded-lg px-2 py-3 text-xs font-bold text-[var(--rr-forest)] hover:text-[var(--rr-emerald)] hover:no-underline sm:px-3 sm:text-sm ${focus}`}
              >
                Log in
              </Link>
              <Link
                to="/register"
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#bfa36d] bg-[var(--rr-emerald)] px-3 text-xs font-bold text-white! shadow-[0_7px_17px_#073c3122] hover:bg-[var(--rr-emerald-dark)] hover:text-white! hover:no-underline sm:gap-2 sm:px-5 sm:text-sm ${focus}`}
              >
                Create account{' '}
                <ArrowRight
                  className="hidden sm:inline-block"
                  size={17}
                  aria-hidden="true"
                />
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section
          className={`${container} grid items-center gap-6 pb-5 pt-2 sm:gap-9 sm:pb-8 sm:pt-6 md:pb-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:pt-9`}
          aria-labelledby="rr-home-title"
        >
          <div className="min-w-0">
            <p className="mb-0 inline-flex items-center gap-2.5 rounded-full border border-[#dcc89f] bg-[#edf6ed] px-3 py-2 text-[10px] font-extrabold tracking-[0.9px] text-[var(--rr-emerald-dark)] sm:px-4 sm:text-xs">
              <span className="size-2.5 shrink-0 rounded-full bg-[var(--rr-gold)]" />
              AMBULANCE RESPONSE IN BANGLADESH
            </p>
            <h1
              id="rr-home-title"
              className="mb-0 mt-5 text-[clamp(43px,5vw,80px)] font-extrabold leading-[1.06] tracking-[-2px] text-[var(--rr-forest)] lg:tracking-[-3px]"
            >
              Emergency help{' '}
              <span className="block text-[var(--rr-gold)]">in one tap.</span>
            </h1>
            <p className="mb-0 mt-3 max-w-[550px] text-base leading-[1.7] text-[var(--rr-muted)] sm:text-lg lg:text-[20px]">
              Request an ambulance, share your location, and follow the response
              on a map.
            </p>
            <div className="mt-5 flex w-full gap-2 sm:mt-6 sm:flex-wrap sm:gap-3">
              <Link
                to={requestPath}
                className={`inline-flex min-h-[50px] min-w-0 flex-[1.15] items-center justify-center gap-1.5 rounded-xl border border-[#b99653] bg-[var(--rr-emerald)] px-2.5 text-[12px] font-extrabold text-white! shadow-[0_13px_27px_#0e5d4930] transition hover:-translate-y-0.5 hover:bg-[var(--rr-emerald-dark)] hover:text-white! hover:no-underline motion-reduce:transform-none sm:min-h-[56px] sm:flex-none sm:gap-2.5 sm:px-5 sm:text-[15px] ${focus}`}
              >
                <Ambulance
                  className="size-[17px] shrink-0 sm:size-[21px]"
                  aria-hidden="true"
                />
                <span className="truncate sm:hidden">
                  {user ? 'Dashboard' : 'Get help'}
                </span>
                <span className="hidden sm:inline">
                  {user ? 'Open my dashboard' : 'Request an ambulance'}
                </span>
                <ArrowRight
                  className="hidden shrink-0 sm:inline-block"
                  size={18}
                  aria-hidden="true"
                />
              </Link>
              <a
                href="#how-it-works"
                className={`inline-flex min-h-[50px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border border-[#cdbb94] bg-white px-2 text-[12px] font-extrabold text-[var(--rr-forest)] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f7f3e8] hover:no-underline motion-reduce:transform-none sm:min-h-[56px] sm:flex-none sm:gap-2.5 sm:px-5 sm:text-[15px] ${focus}`}
              >
                How it works{' '}
                <ArrowRight
                  className="hidden sm:inline-block"
                  size={18}
                  aria-hidden="true"
                />
              </a>
            </div>
            {/* <p className="mb-0 mt-3 flex max-w-[570px] sm:mt-5 items-start gap-2 text-[13px] leading-relaxed text-[var(--rr-muted)]">
              <ShieldCheck
                size={17}
                className="mt-0.5 shrink-0 text-[var(--rr-emerald)]"
                aria-hidden="true"
              />
              <span>
                Service is not live yet. For an emergency, call{' '}
                <a
                  href="tel:999"
                  className={`font-extrabold text-[#b32734] underline ${focus}`}
                >
                  999
                </a>
                .
              </span>
            </p> */}
          </div>
          <div className="min-w-0">
            <AmbulanceIllustration />
          </div>
        </section>

        <div className={container}>
          <div className="mb-6 grid grid-cols-3 gap-2 rounded-2xl bg-[linear-gradient(105deg,#ebf6ec,#fffaf0_50%,#e9f3eb)] p-2 sm:gap-3 sm:p-4 md:mb-7 md:rounded-[24px] md:border md:border-[#e2e7d4] md:p-6 md:shadow-[0_13px_30px_#145b4b10]">
            {[
              {
                title: 'Easy request',
                description: 'Ask for help in a few taps.',
                Icon: Zap,
              },
              {
                title: 'Your location',
                description: 'Show exactly where help is needed.',
                Icon: MapPin,
              },
              {
                title: 'Clear updates',
                description: 'Follow the emergency response.',
                Icon: BellRing,
              },
            ].map(({ title, description, Icon }, index) => (
              <div
                key={title}
                className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-[#dde7da] bg-white/90 px-1 py-3 text-center shadow-sm sm:gap-2.5 sm:px-3 md:flex-row md:justify-center md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:py-0 md:text-left md:shadow-none ${index ? 'md:border-l md:border-[#d9e3d6] md:pl-6' : ''} ${index < 2 ? 'md:pr-6' : ''}`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${index === 1 ? 'bg-[#f7edd6] text-[#96722e]' : 'bg-[#d9ede1] text-[var(--rr-emerald)]'} sm:size-13 md:size-15`}
                >
                  <Icon
                    className="size-5 sm:size-6 md:size-7"
                    aria-hidden="true"
                  />
                </span>
                <div>
                  <strong className="block text-[11px] font-extrabold leading-tight text-[var(--rr-forest)] min-[390px]:text-xs sm:text-sm md:text-base">
                    {title}
                  </strong>
                  <small className="mt-0.5 hidden text-xs leading-relaxed text-[var(--rr-muted)] md:block md:text-[13px]">
                    {description}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </div>

        <section
          id="how-it-works"
          className="scroll-mt-6 bg-[linear-gradient(150deg,#f3f8f1,#fbfaf4_53%,#eaf4ec)] py-8 sm:py-11 md:py-14"
          aria-labelledby="rr-steps-title"
        >
          <div className={container}>
            <SectionHeading
              eyebrow="HOW IT WORKS"
              title="Getting help is"
              emphasis="simple."
              description="Three easy steps from your request to the response."
              Icon={Play}
              id="rr-steps-title"
            />
            <div className="grid gap-3 sm:gap-5 md:grid-cols-3 lg:gap-6">
              {steps.map(({ title, description, image, Icon }, index) => (
                <article
                  className={`${card} relative flex items-center gap-3 p-2.5 sm:block sm:p-3 sm:pb-6`}
                  key={title}
                >
                  <img
                    className="aspect-square w-[39%] shrink-0 rounded-[15px] bg-[#f2f6ed] object-cover sm:aspect-[1.5/1] sm:w-full sm:rounded-[16px]"
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="min-w-0 flex-1 pr-1 sm:px-3 sm:pt-4">
                    <CardHeading Icon={Icon}>{title}</CardHeading>
                    <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--rr-muted)] sm:text-[15px]">
                      {description}
                    </p>
                  </div>
                  {index < steps.length - 1 && (
                    <span
                      className="absolute -right-7 top-[45%] z-10 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-[#ddc58d] bg-white text-[var(--rr-emerald)] shadow-md lg:grid"
                      aria-hidden="true"
                    >
                      <ArrowRight size={21} />
                    </span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="features"
          className="scroll-mt-6 py-8 sm:py-11 md:py-14"
          aria-labelledby="rr-features-title"
        >
          <div className={container}>
            <SectionHeading
              eyebrow="OUR SERVICES"
              title="Everything you need,"
              emphasis="in one place."
              description="Request help, share your location, find care, and stay updated."
              Icon={Layers3}
              id="rr-features-title"
            />
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4 xl:gap-5">
              {features.map(({ title, description, image, Icon }) => (
                <article
                  className={`${card} p-2 pb-3 sm:p-3 sm:pb-6`}
                  key={title}
                >
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-[1.45/1] w-full rounded-[13px] bg-[#eff5e9] object-cover sm:aspect-[1.87/1] sm:rounded-[16px]"
                  />
                  <div className="px-1 pt-3 sm:px-2.5 sm:pt-4">
                    <CardHeading Icon={Icon} gold>
                      {title}
                    </CardHeading>
                    <p className="mb-0 mt-1.5 text-[12px] leading-snug text-[var(--rr-muted)] sm:mt-2 sm:text-sm sm:leading-relaxed">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="who-we-help"
          className="scroll-mt-6 bg-[linear-gradient(150deg,#f3f8f1,#fbfaf4_53%,#eaf4ec)] py-8 sm:py-11 md:py-14"
          aria-labelledby="rr-people-title"
        >
          <div className={container}>
            <SectionHeading
              eyebrow="WHO WE HELP"
              title="Built for the people"
              emphasis="who need it."
              description="One place for people, ambulance drivers, and response teams."
              Icon={Users}
              id="rr-people-title"
            />
            <div className="grid gap-3 sm:gap-5 md:grid-cols-3 lg:gap-6">
              {people.map(({ title, description, image, Icon }) => (
                <article
                  className={`${card} flex items-center gap-3 p-2.5 sm:block sm:p-3 sm:pb-6`}
                  key={title}
                >
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-[39%] shrink-0 rounded-[15px] bg-[#eff5e9] object-cover sm:aspect-[2.1/1] sm:w-full sm:rounded-[16px]"
                  />
                  <div className="min-w-0 flex-1 pr-1 sm:px-3 sm:pt-4">
                    <CardHeading Icon={Icon}>{title}</CardHeading>
                    <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--rr-muted)] sm:text-[15px]">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="safety"
          className={`${container} scroll-mt-6 py-8 sm:py-10`}
          aria-labelledby="rr-emergency-title"
        >
          <div className="flex flex-wrap items-center gap-5 rounded-[24px] border border-[#ac9257] bg-[linear-gradient(125deg,#123e33,#0a312c)] p-6 text-white sm:p-8">
            <span className="grid size-15 shrink-0 place-items-center rounded-[18px] border border-[#c3a66c7a] bg-white/10 sm:size-18">
              <HeartPulse size={30} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 basis-[260px]">
              <h2
                id="rr-emergency-title"
                className="mb-0 text-2xl font-extrabold leading-snug text-white sm:text-[27px]"
              >
                Need emergency help right now?
              </h2>
              <p className="mb-0 mt-2 max-w-[710px] text-sm leading-relaxed text-[#e0eae1] sm:text-[15px]">
                RapidRescue is not yet connected to ambulance services. In
                Bangladesh, call 999 for immediate help.
              </p>
            </div>
            <a
              href="tel:999"
              className={`inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-[#9d2732] hover:bg-[#fff8f4] hover:no-underline ${focus}`}
            >
              <Phone size={20} aria-hidden="true" /> Call 999
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e2e6dc] bg-[#f3f6ee] py-7 text-[var(--rr-muted)]">
        <div
          className={`${container} flex flex-wrap items-center justify-between gap-4`}
        >
          <div className="flex flex-col gap-1">
            <strong className="text-xl font-extrabold text-[var(--rr-forest)]">
              RapidRescue
            </strong>
            <span className="text-xs">
              Emergency ambulance response platform
            </span>
          </div>
          <p className="mb-0 text-xs">
            Making it easier to request help and follow the response.
          </p>
          <a
            href="tel:999"
            className={`text-sm font-extrabold text-[var(--rr-emerald)] hover:underline ${focus}`}
          >
            Emergency: 999
          </a>
        </div>
      </footer>
    </div>
  );
}
