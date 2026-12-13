# OutThere (Offline Club)

> **Nu-ți luăm ce-ți place, îl mutăm în lumea reală.**

Partea tehnică a proiectului: cum funcționează, documentația, setup-ul și structura folderului. Prezentarea proiectului, scopul, stack-ul și echipa sunt în [README-ul principal](../README.md).

Numele produsului e **OutThere**, cu un hamster ca mascotă. În cod, în folder și în unele docs a rămas numele de lucru, Offline Club.

OutThere e o aplicație web pentru studenții și tinerii de 18–25 de ani din Cluj, care le înlocuiește obiceiurile de pe telefon cu activități sociale reale. O aplicație mică de Android află pe ce aplicații stai și la ce ore. Site-ul creează apoi automat activități 1 la 1 sau în grup pentru oamenii care au același obicei în același interval.

**Exemplu:** șase oameni din același cartier se joacă pe telefon între 18:00 și 20:00. Aplicația le propune „Seară de board games, joi 18:30, la o cafenea din apropiere”.

---

## Cum funcționează, pe scurt

1. **Îți faci cont pe site:** hobby-uri, oraș, gen, stil social, ora până la care poți participa la activități și un chestionar scurt despre obiceiuri.
2. **Conectezi telefonul:** instalezi aplicația Android, introduci codul de conectare de pe site și dai acces la datele de utilizare.
3. **Site-ul îți află obiceiurile**, de exemplu „Jocuri, luni–joi, 18:00–20:00”, din istoricul pe care telefonul îl are deja.
4. **Primești 5 activități pe zi**, fiecare la ora unui obicei al tău. Acum activitățile vin din intervalele săptămânale din `supabase/seed_v2.sql`; generatorul automat e planificat (OC26).
5. **Te înscrii.** Activitatea se confirmă când se adună minimul de participanți; altfel se anulează cu 3 ore înainte.
6. **Vă întâlniți** și confirmați prezența cu un cod de 4 cifre.
7. **După:** impresii, prieteni noi și timpul câștigat, afișat pe profil.

Detalii în [fluxul utilizatorului](docs/flux.md). Modelul vizual al listei aprobate de echipă e pagina **`/demo3`** din site (OC31).

---

## Documentație

| Document | Ce găsești acolo |
|---|---|
| [Ideea](docs/idee.md) | Problema, soluția, publicul, concurența și ce ne diferențiază |
| [Fluxul utilizatorului](docs/flux.md) | Pașii, de la cont la activitate, plus provocarea „fără telefon” |
| [Funcționalități](docs/functionalitati.md) | Ce intră în MVP, ce e bonus și ce apare doar în pitch |
| [Algoritmul](docs/algoritm.md) | Generatorul de activități, scorul, trust score-ul și un exemplu calculat |
| [Arhitectura](docs/arhitectura.md) | Site + Supabase + Android, tabelele, structura folderului |
| [Siguranță și etică](docs/siguranta.md) | Măsurile de siguranță și riscurile |
| [Pitch](docs/pitch.md) | Structura prezentării și răspunsurile la întrebările juriului |
| [Decizii](docs/decizii.md) | Ce am hotărât, când, plus întrebările încă deschise |
| [Sarcini](../TASKS.md#offline-club-demo-oc) | Ce e de făcut și cine lucrează la ce (secțiunea `OC*` din `TASKS.md`) |

---

## Stack

| Parte | Tehnologie |
|---|---|
| Site | Next.js 16, React 19, TypeScript, Tailwind CSS 4, PWA, deploy pe Vercel, teste cu Vitest |
| Backend | Supabase (`@supabase/supabase-js`): autentificare cu email, Postgres cu RLS, funcții SQL (înscriere, cod de 4 cifre, sugestii, bănuți, magazin), Realtime pentru chat |
| Android | Kotlin, UsageStatsManager, WorkManager (`androidx.work`), WebView cu site-ul |

## Structura folderului

```
offline-club/
├── README.md          ← fișierul ăsta
├── docs/              ← documentația proiectului
├── web/               ← site-ul (Next.js); paginile /demo, /demo2, /demo3
├── android/           ← aplicația colector (Kotlin)
├── supabase/
│   ├── README.md      ← cum aplici migrările + note pentru cod
│   ├── migrations/    ← schema bazei de date (doar fișiere noi, nu modificăm migrările vechi)
│   ├── seed.sql       ← persoanele de demo (v1)
│   ├── SEED.md        ← ce conține seed.sql
│   ├── seed_v2.sql    ← locuri, activități pe 7 zile și sugestiile zilei (feed-ul v2)
│   └── SEED_V2.md     ← ce conține seed_v2.sql
└── .env.example       ← numele variabilelor de mediu, fără valori
```

Tot codul Offline Club stă în `offline-club/`, ca să nu se ciocnească cu alte demo-uri din repo.

## Cum rulezi proiectul

**Site-ul:**
```bash
cd offline-club/web
cp ../.env.example .env.local   # apoi completezi valorile, fără să le pui în git
npm install
npm run dev                     # http://localhost:3000
```

**Baza de date:** din dashboard-ul Supabase (SQL Editor) sau cu CLI-ul, în ordinea asta:
1. toate migrările din `supabase/migrations/`, în ordinea numerelor din nume ([`supabase/README.md`](supabase/README.md));
2. `supabase/seed.sql`: persoanele de demo ([`SEED.md`](supabase/SEED.md)); opțional, dar cu el activitățile au deja participanți;
3. `supabase/seed_v2.sql`: locurile, activitățile și sugestiile zilei ([`SEED_V2.md`](supabase/SEED_V2.md)). Fără el, `/feed` e gol. Rulează-l din nou în fiecare dimineață de demo și după ce îți faci cont nou.

**Aplicația Android:** build și instalare prin cablu în [`android/README.md`](android/README.md).

## Echipa

Cine a construit ce: [README-ul principal](../README.md#echipa).

## Cum lucrăm

Regulile sunt în [`AGENTS.md`](../AGENTS.md), pe scurt:
- Îți revendici o sarcină în [`TASKS.md`](../TASKS.md) înainte să scrii cod.
- Un branch pe sarcină (`nume/OCx-descriere`), PR-uri mici, merge des.
- Fără secrete în repo și fără dependențe noi fără acordul echipei.
- Orice decizie nouă despre produs se trece în [decizii.md](docs/decizii.md).
