<div align="center">

<img src="offline-club/web/public/brand/logo.png" alt="OutThere" width="280">

### Nu-ți luăm ce-ți place. Îl mutăm în lumea reală.

O aplicație care află când stai degeaba pe telefon și îți propune, exact atunci,<br>
o activitate reală cu oameni din apropiere care au același obicei.

[**Site-ul live**](https://outthere-three.vercel.app) · [**Pitch (PDF)**](offline-club/docs/pitch/OutThere-pitch.pdf) · [**Documentația**](offline-club/README.md) · [**Sarcinile**](TASKS.md)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-149ECA?logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Kotlin](https://img.shields.io/badge/Android_·_Kotlin-7F52FF?logo=kotlin&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)

Echipa **BM_RRRE** · **Hermes Hackathon**, Cluj, decembrie 2026 · tema **Digital Wellbeing**

</div>

---

## Problema

Tinerii își petrec serile pe telefon în loc să le petreacă cu alți oameni. Te simți singur, așa că stai pe telefon; stai pe telefon, așa că nu cunoști pe nimeni. Rețelele sociale câștigă cu cât stai mai mult, iar aplicațiile de screen time doar îți blochează telefonul, fără să-ți dea nimic în loc. Seara rămâne goală și o umpli tot cu scroll.

**Oamenii nu vor doar „mai puțin telefon”. Vor ceva mai bun în locul lui.**

## Soluția

**OutThere** e o rețea socială care vrea să o închizi. Nu are postări și nici profiluri de răsfoit, doar activități:

1. **Îți afli obiceiurile.** O aplicație mică de Android citește din telefon pe ce aplicații stai și la ce ore, de exemplu „Jocuri, luni–joi, 18:00–20:00”.
2. **Primești 5 activități pe zi**, fiecare programată fix în intervalul în care altfel ai fi dat scroll, cu oameni care au același obicei.
3. **Te înscrii.** Activitatea se confirmă când se adună minimul de oameni, altfel se anulează cu 3 ore înainte.
4. **Vă vedeți** într-un loc real din Cluj și confirmați prezența cu un cod de 4 cifre.
5. **Câștigi** încredere, prieteni noi, bănuți pentru hamsterul tău și timpul recâștigat, afișat pe profil.

> **Exemplu:** șase oameni din același cartier se joacă pe telefon între 18:00 și 20:00. OutThere le propune „Seară de board games, joi la 18:30, la o cafenea din apropiere”.

## Ce face aplicația

| | |
|---|---|
| **Onboarding** | Cont cu email, nume și username, hobby-uri, aplicațiile pe care vrei să le folosești mai puțin, obiectivul zilnic, timpul liber și ora până la care poți ieși |
| **Telefonul** | Aplicația Android trimite o dată pe oră timpul petrecut în fiecare aplicație; `/panou` îl arată pe zile și pe ore |
| **Feed-ul zilei** | 5 activități, una pe ecran, potrivite cu obiceiurile, stilul social (1 la 1 sau grup) și ora ta maximă |
| **Activitatea** | Înscriere și retragere, invitații pentru prieteni, codul de 4 cifre la întâlnire, chat de grup care se închide la 24 de ore după |
| **Încredere și siguranță** | Trust score pe 4 niveluri, impresii și raportări după întâlnire, blocare, filtru „doar același gen”, activități doar pentru femei |
| **Provocarea „fără telefon”** | Nicio activitate potrivită? Nu folosi telefonul după ora ta maximă și a doua zi primești 7 activități în loc de 5 |
| **Bănuți, streak și hamster** | Bănuții se câștigă doar offline (întâlniri, săptămâni cu mai puțin telefon, zile la rând cu ieșiri) și se cheltuie pe hainele hamsterului din `/magazin` |

## Scopul proiectului

**Pentru cine:** studenți și tineri de 18–25 de ani din Cluj. Lansarea ar porni cu bobocii unei singure facultăți.

**Ce am construit la hackathon:** site-ul complet (el e aplicația), baza de date cu regulile scrise în SQL și aplicația Android care colectează datele și deschide site-ul. Locurile sunt 17 locuri reale din Cluj, iar activitățile pe o săptămână vin din [`seed_v2.sql`](offline-club/supabase/seed_v2.sql).

**Ce nu intră în demo:**

- **Generatorul automat de activități** e descris în [algoritm](offline-club/docs/algoritm.md) și e în lucru (OC26). Deocamdată activitățile vin din seed.
- **Un pilot cu oameni din afara echipei** e primul pas după hackathon.
- **Doar în pitch:** parteneriatele cu localurile (comision pe fiecare vizită confirmată cu codul), „Ora Offline” săptămânală, verificarea cu buletinul și iPhone-ul (Apple nu permite citirea automată a timpului pe ecran).

Lista completă e în [funcționalități](offline-club/docs/functionalitati.md), iar deciziile în [decizii.md](offline-club/docs/decizii.md).

## Stack

| Parte | Tehnologie | Ce face |
|---|---|---|
| **Site** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4 | Toată aplicația: paginile, API-urile din `app/api/`, PWA. Găzduit pe Vercel |
| **Backend** | Supabase: Postgres, Auth, Row Level Security, Realtime | Datele și regulile: înscrierea, codul de 4 cifre, trust score-ul, bănuții și magazinul sunt funcții SQL, iar RLS decide cine vede ce |
| **Android** | Kotlin, `UsageStatsManager`, WorkManager, WebView | Citește timpul pe aplicații, îl trimite o dată pe oră și arată site-ul în aplicație |
| **Teste** | Vitest | 558 de teste pe logica din `lib/` și pe API-uri, plus verificări SQL în `supabase/tests/` |

```mermaid
flowchart LR
    A["Telefon Android<br/>UsageStatsManager + WorkManager"] -- "timpul pe aplicații, o dată pe oră" --> DB[("Supabase<br/>Postgres + RLS + Auth")]
    A -- "WebView" --> W["Site Next.js<br/>pe Vercel"]
    B["Browser"] --> W
    W -- "supabase-js" --> DB
    DB -- "Realtime: chat" --> W
```

Tabelele și funcțiile sunt descrise în [arhitectura](offline-club/docs/arhitectura.md).

## Rulează local

```bash
cd offline-club/web
cp ../.env.example .env.local   # completezi cheile Supabase, fără să le pui în git
npm install
npm run dev                     # http://localhost:3000
npm test                        # testele Vitest
```

**Baza de date:** rulezi migrările din [`offline-club/supabase/migrations/`](offline-club/supabase/migrations/) în ordinea din nume, apoi `seed_v2.sql` ([pașii](offline-club/supabase/README.md)).
**Aplicația Android:** [`offline-club/android/README.md`](offline-club/android/README.md).

## Ce găsești în repo

```
.
├── offline-club/          ← proiectul (numele de lucru era Offline Club)
│   ├── web/               ← site-ul Next.js
│   ├── android/           ← aplicația Android (Kotlin)
│   ├── supabase/          ← migrările, seed-urile și verificările SQL
│   └── docs/              ← ideea, fluxul, algoritmul, arhitectura, siguranța, pitch-ul
├── docs/                  ← ideile de la început și research
├── TASKS.md               ← cine lucrează la ce (sarcinile OC1–OC76)
└── AGENTS.md              ← regulile de lucru pentru oameni și agenții AI
```

## Echipa

| | Ce a construit |
|---|---|
| **Vasile** | Baza de date și API-urile, feed-ul și activitățile, aplicația Android, `/panou`, pitch deck-ul |
| **Darius** | Ideea de la care am pornit, documentația, review-uri și reparații de securitate și confidențialitate în SQL și pe site |
| **Matei** | Brandul OutThere și tema vizuală, onboarding-ul v2, chatul activităților, scriptul pitch-ului |
| **Mihael** | Bănuții, magazinul și hainele hamsterului, streak-ul de zile cu ieșiri |

## Cum lucrăm

Patru oameni, fiecare cu agentul lui AI, pe laptopuri diferite. Git e singura stare comună:

1. Revendici o sarcină în [`TASKS.md`](TASKS.md) înainte să scrii cod.
2. Lucrezi pe branch-ul tău (`nume/OCx-descriere`), cu PR-uri mici și merge des.
3. Fără secrete în repo și fără dependențe noi fără acordul echipei.

Toate regulile sunt în [`AGENTS.md`](AGENTS.md).

## Prezentarea

[**Pitch-ul OutThere (PDF)**](offline-club/docs/pitch/OutThere-pitch.pdf)
