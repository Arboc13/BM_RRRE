# Site-ul OutThere (Offline Club)

Site-ul e produsul: cont și onboarding, feed-ul cu activități, pagina activității cu codul de 4 cifre, profilul, `/panou` cu timpul pe telefon, `/conectare` pentru telefon și `/magazin` pentru hamster. Next.js + Tailwind, datele vin din Supabase. Fontul e Inter (`app/layout.tsx`).

Despre proiect: [`../README.md`](../README.md). Baza de date: [`../supabase/README.md`](../supabase/README.md).

## Configurare

```bash
cd offline-club/web
cp ../.env.example .env.local
npm install
```

În `.env.local` completezi trei variabile, din dashboard-ul Supabase (Project Settings → API):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`: doar pe server; nu ajunge niciodată în browser sau în aplicația Android.

`.env.local` nu intră în git.

## Comenzi

| Comandă | Ce face |
|---|---|
| `npm run dev` | Pornește site-ul pe http://localhost:3000 |
| `npm test` | Rulează testele (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | Build de producție |

Fără `supabase/seed_v2.sql` rulat pe proiect, `/feed` e gol (vezi [`../supabase/SEED_V2.md`](../supabase/SEED_V2.md)).
