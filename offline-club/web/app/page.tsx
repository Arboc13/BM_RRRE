import { DiceIcon, GamepadIcon, PeopleIcon, PhoneIcon } from "@/app/_ui/icons";
import "./_ui/motion.css";
import { HomeActions, HomeTopLink } from "./_ui/HomeActions";
import { PHOTOS, PhotoBackdrop } from "./_ui/Photo";
import { Card, Logo } from "./_ui/ui";

/** Illustrative week: minutes on games per hour, 14:00-22:00 (not real data). */
const SAMPLE_HOURS = [
  { h: 14, m: 6 },
  { h: 15, m: 9 },
  { h: 16, m: 14 },
  { h: 17, m: 22 },
  { h: 18, m: 52 },
  { h: 19, m: 58 },
  { h: 20, m: 31 },
  { h: 21, m: 12 },
  { h: 22, m: 8 },
];

const STEPS = [
  {
    icon: <PhoneIcon />,
    title: "Telefonul îți spune când",
    body: "O aplicație mică de Android vede doar pe ce categorii de aplicații stai și la ce ore. Fără conținut, fără mesaje.",
  },
  {
    icon: <DiceIcon />,
    title: "Primești 5 activități pe zi",
    body: "Exact la orele în care de obicei dai scroll: board games, șah, film, sport, cu oameni din apropiere.",
  },
  {
    icon: <PeopleIcon />,
    title: "Te vezi cu oameni reali",
    body: "Activitatea se confirmă când se adună minimul. Vă întâlniți, confirmați cu un cod și vezi timpul câștigat.",
  },
];

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-stone-50 text-stone-900">
      <header className="absolute inset-x-0 top-0 z-10 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
          <Logo />
          <HomeTopLink />
        </div>
      </header>

      <main>
        <section className="relative flex min-h-[44rem] items-center text-white lg:min-h-screen">
          <PhotoBackdrop photo={PHOTOS.hero} priority />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pb-16 pt-32 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-28">
            <div className="oc-fade-up">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                <span className="h-2 w-2 rounded-full bg-fur" aria-hidden /> Digital wellbeing · Cluj
              </p>
              <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
                Rețeaua socială care vrea <span className="text-fur">s-o închizi.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-white/85">
                Nu-ți luăm ce-ți place, îl mutăm în lumea reală. Dacă te joci pe telefon între 18 și 20, îți propunem o seară
                de board games la 18:30, cu oameni care fac la fel.
              </p>
              <div className="mt-8">
                <HomeActions />
              </div>
            </div>

            <HabitToActivity />
          </div>
        </section>

        <section aria-labelledby="cum-titlu" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 id="cum-titlu" className="text-sm font-semibold uppercase tracking-wide text-stone-500">
            Cum funcționează
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Card key={s.title} lift>
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-2xl" aria-hidden>
                    {s.icon}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-stone-400">Pasul {i + 1}</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-stone-600">{s.body}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative mx-auto max-w-7xl px-4 pb-10 text-center text-sm text-stone-400 sm:px-6">
        Atât pentru azi. Ne vedem offline.
      </footer>
    </div>
  );
}

/** Animated example: a habit window on the phone turns into an activity card. */
function HabitToActivity() {
  const max = Math.max(...SAMPLE_HOURS.map((x) => x.m));
  return (
    <div
      className="relative mx-auto w-full max-w-md"
      role="img"
      aria-label="Exemplu: obiceiul de jocuri de la 18 la 20 devine o seară de board games"
    >
      <Card className="oc-fade-up" style={{ animationDelay: "120ms" }}>
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">De obicei, pe telefon</p>
        <p className="mt-1 font-semibold"><GamepadIcon /> Jocuri · luni–joi</p>
        <div className="mt-4 flex h-28 items-end gap-1.5" aria-hidden>
          {SAMPLE_HOURS.map(({ h, m }, i) => {
            const hot = h >= 18 && h < 20;
            return (
              <div key={h} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  className={`oc-grow-y w-full rounded-t-md ${hot ? "bg-gradient-to-t from-orange-500 to-amber-400" : "bg-stone-200"}`}
                  style={{ height: `${(m / max) * 100}%`, animationDelay: `${300 + i * 60}ms` }}
                />
                <span className={`text-[10px] ${hot ? "font-semibold text-orange-600" : "text-stone-400"}`}>{h}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-stone-600">
          <b className="text-orange-600">18:00–20:00</b> · aproape o oră pe zi
        </p>
      </Card>

      <div className="flex justify-center py-2 text-2xl text-white" aria-hidden>
        <span className="oc-bob inline-block">↓</span>
      </div>

      <section
        className="oc-pop oc-gradient relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700 p-5 text-white shadow-xl shadow-emerald-900/20"
        style={{ animationDelay: "900ms" }}
      >
        <span aria-hidden className="absolute -right-3 -top-4 text-7xl opacity-20">
          <DiceIcon />
        </span>
        <p className="text-xs font-semibold uppercase tracking-wide text-white/70">Propunerea de azi</p>
        <p className="mt-1 text-xl font-bold">Seară de board games</p>
        <p className="mt-1 text-sm text-white/85">Joi, 18:30 · Cafenea în Mărăști · la 600 m</p>
        <div className="mt-4 flex items-center justify-between">
          <div className="flex -space-x-2" aria-hidden>
            {["A", "M", "I", "R"].map((c, i) => (
              <span
                key={c}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-emerald-600 ${["bg-amber-200 text-amber-900", "bg-sky-200 text-sky-900", "bg-rose-200 text-rose-900", "bg-violet-200 text-violet-900"][i]}`}
              >
                {c}
              </span>
            ))}
          </div>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">4 din 4 minim · confirmată</span>
        </div>
      </section>
    </div>
  );
}
