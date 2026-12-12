import { Card } from './ui';

const STEPS = [
  {
    title: '1. Obiceiurile',
    text: 'Aplicația Android trimite în fiecare oră categoria, aplicația și minutele. Un obicei e o categorie și un interval de 2 ore cu peste 45 de minute, în cel puțin 3 zile pe săptămână. Până sunt destule date, folosim chestionarul inițial.',
  },
  {
    title: '2. Gruparea',
    text: 'Intră în același grup oamenii cu aceeași categorie, cu intervale care se suprapun cel puțin o oră, cu o zi comună și la cel mult 5 km de un loc potrivit. Filtrul „doar același gen” e respectat.',
  },
  {
    title: '3. Activitatea',
    text: 'Pentru fiecare grup alegem activitatea care înlocuiește cel mai bine obiceiul (jocuri → board games, video scurt → improvizație sau sport, streaming → film cu discuție), la începutul intervalului comun, în cel mai apropiat loc deschis.',
  },
  {
    title: '4. Feed-ul',
    text: 'Fiecare activitate primește un scor pentru fiecare om, iar tu vezi 5 pe zi, în proporția dată de stilul tău social. Generatorul rulează noaptea, pentru următoarele 7 zile.',
  },
];

const MAPPING = [
  ['Jocuri', 'Board games, turneu de ping-pong', 'Grup, 3–6'],
  ['Jocuri (introvertiți)', 'Șah sau un joc de cărți', '1 la 1'],
  ['Video scurt', 'Plimbare de fotografie, improvizație, sport', 'Grup, 3–8'],
  ['Social media', 'Cafea și conversație, schimb de limbi', '1 la 1 sau 2–4'],
  ['Streaming', 'Seară de film urmată de discuție', 'Grup, 4–10'],
  ['Muzică și podcasturi', 'Karaoke, jam session, concert local', 'Grup, 3–8'],
];

export default function HowItWorks() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cum funcționează</h1>
        <p className="mt-1 max-w-2xl text-stone-500">Nu-ți luăm ce-ți place, îl mutăm în lumea reală. Screen time-ul decide ce îți propunem și când, nu cine e mai bun.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => (
          <Card key={s.title} lift className="oc-fade-up" style={{ animationDelay: `${i * 90}ms` }}>
            <h2 className="mb-2 font-semibold">{s.title}</h2>
            <p className="text-sm text-stone-600">{s.text}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Scorul unei activități, între 0 și 1</h2>
          <p className="rounded-xl bg-stone-900 px-4 py-3 text-center font-mono text-sm text-white">
            0,40·O + 0,20·H + 0,15·D + 0,15·S + 0,10·M
          </p>
          <ul className="mt-3 flex flex-col gap-1 text-sm text-stone-600">
            <li><b>O</b>, obicei: cât din intervalul tău de pe telefon acoperă activitatea</li>
            <li><b>H</b>, hobby: 1 dacă ține de hobby-urile tale, 0,5 dacă e înrudită</li>
            <li><b>D</b>, distanță: 1 − km / 5</li>
            <li><b>S</b>, stil social: 1 dacă formatul ți se potrivește, 0,5 altfel</li>
            <li><b>M</b>, minim: 1 dacă mai lipsește un singur om, ca să fie anulate cât mai puține</li>
          </ul>
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr><th className="py-1 font-medium">Stil</th><th className="font-medium">1 la 1</th><th className="font-medium">Grup</th></tr>
            </thead>
            <tbody>
              <tr className="border-t border-stone-100"><td className="py-1.5">Introvertit</td><td>3</td><td>2, maximum 4 oameni</td></tr>
              <tr className="border-t border-stone-100"><td className="py-1.5">La mijloc</td><td>2</td><td>3</td></tr>
              <tr className="border-t border-stone-100"><td className="py-1.5">Extrovertit</td><td>1</td><td>4</td></tr>
            </tbody>
          </table>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Ce activitate înlocuiește fiecare obicei</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr><th className="py-1 font-medium">Pe telefon</th><th className="font-medium">Activitate</th><th className="font-medium">Format</th></tr>
            </thead>
            <tbody>
              {MAPPING.map(([phone, activity, format]) => (
                <tr key={phone} className="border-t border-stone-100">
                  <td className="py-1.5 pr-2 font-medium">{phone}</td>
                  <td className="pr-2 text-stone-600">{activity}</td>
                  <td className="text-stone-600">{format}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 className="mt-4 text-sm font-semibold">Reguli care îi protejează pe toți</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-stone-600">
            <li>Prima activitate cu oameni noi e mereu într-un loc public. După 22:00, doar activități de grup.</li>
            <li>Confirmată la minimul de participanți, anulată cu 3 ore înainte dacă nu se adună.</li>
            <li>Cine stă puțin pe telefon primește activități după hobby-uri și nu e dezavantajat.</li>
            <li>Impresii doar pozitive și publice; problemele merg privat la moderare.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
