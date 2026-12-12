import { ACTIVITIES, PLACES } from '@/lib/demo3/data';
import { Card } from './ui';

export default function PlacesView() {
  const places = [...PLACES].sort((a, b) => Number(b.partner) - Number(a.partner) || a.distanceKm - b.distanceKm);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Locuri</h1>
        <p className="mt-1 max-w-2xl text-stone-500">
          Activitățile au loc doar în locuri publice sau partenere, verificate de echipă. Localurile partenere plătesc ca să fie recomandate,
          iar noi le marcăm mereu așa. În pitch: reduceri pentru activitățile verificate.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {places.map((p, i) => {
          const count = ACTIVITIES.filter((a) => a.placeId === p.id).length;
          return (
            <Card key={p.id} lift className="oc-fade-up flex flex-col gap-2" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${p.partner ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'}`}>
                  {p.partner ? 'partener' : 'public'}
                </span>
              </div>
              <p className="text-sm text-stone-500">{p.kind}</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-stone-400">Program</dt>
                  <dd>{p.hours}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-400">Distanță</dt>
                  <dd>{p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm} km`}</dd>
                </div>
              </dl>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {p.goodFor.map((g) => (
                  <span key={g} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{g}</span>
                ))}
              </div>
              <p className="mt-auto pt-2 text-xs text-stone-500">{count === 0 ? 'Nicio activitate săptămâna asta' : `${count} ${count === 1 ? 'activitate' : 'activități'} săptămâna asta`}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
