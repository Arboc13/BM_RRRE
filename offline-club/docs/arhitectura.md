# Arhitectura tehnică

[← Înapoi la README](../README.md)

Tot backend-ul stă în Supabase, ca echipa să scrie cât mai puțin cod de server. Aplicația Android doar scrie date, site-ul doar citește activități, iar generatorul le leagă.

```mermaid
flowchart LR
    A[Aplicația Android<br/>colector] -- în fiecare oră:<br/>aplicație, categorie, minute --> B[(Supabase<br/>Postgres)]
    C[Generatorul<br/>rulează noaptea] -- citește datele de utilizare --> B
    C -- scrie obiceiuri și activități --> B
    B -- activități, profil --> D[Site-ul<br/>Next.js PWA]
```

Aplicația Android trimite în fiecare oră categoria, aplicația și minutele. Generatorul rulează noaptea, construiește obiceiurile și creează activitățile, iar site-ul le arată în feed.

## Aplicația Android colector

Folosită doar pentru demo-ul live pe un telefon; nu facem pilot cu participanții.

1. Un singur ecran: acces la datele de utilizare, codul de conectare, starea, „deconectează” sau „deconectează și șterge datele”. La deschidere cere scutirea de la optimizarea bateriei.
2. Conectarea se face cu un cod de 6 caractere afișat pe site (pagina `/conectare`, funcția `create_pairing_code()`), **valabil 10 minute și folosit o singură dată**. Aplicația îl schimbă pe un **token de dispozitiv** prin `pair_device(p_code, p_device_name)`; serverul păstrează doar hash-ul (sha256) tokenului, în `device_tokens`. După 5 coduri greșite de pe același IP, conectarea e blocată 15 minute. Nu e nevoie de parolă pe telefon.
3. Citește minutele pe aplicație și oră din UsageStatsManager, cu categoria din `ApplicationInfo.category` plus lista noastră (de exemplu TikTok → video scurt).
4. La prima conectare trimite și istoricul pe care îl are telefonul (de obicei 7–10 zile).
5. Un job WorkManager rulează o dată pe oră și trimite datele prin `ingest_usage(p_token, p_rows)`, cu cheia anon și tokenul de dispozitiv. Primele 10 aplicații din fiecare trimitere se păstrează cu numele lor; restul se adună pe categorii, fără nume (`_other.<categorie>`), ca totalul pe zi să fie complet. Fiecare oră trimisă o înlocuiește pe cea veche, ca nimic să nu fie numărat de două ori.
6. Deconectarea: din aplicație cu `unpair_device(p_token, p_delete_data)`, opțional cu ștergerea datelor; de pe site, din lista de telefoane de pe `/conectare` (un `delete` pe `device_tokens`). Un telefon deconectat de pe site cere un cod nou.
7. APK-ul se instalează prin cablu. Cheia service-role a Supabase **nu** intră niciodată în APK. Tokenul stă în spațiul privat al aplicației (fără backup).
8. _Bonus:_ notificări primite de la server (remindere de activități, începutul unui interval problematic, provocarea „fără telefon”), cu buton de pornire/oprire.

## Baza de date

Schema e în `offline-club/supabase/migrations/`, iar cum se aplică și ce trebuie știut când scrii cod e în [`supabase/README.md`](../supabase/README.md). Schimbările se fac doar prin fișiere de migrare noi.

**Migrările existente (OC2):**

| Fișier | Conține |
|---|---|
| `20261212000001_core_tables.sql` | `profiles`, `hobbies`, `user_hobbies`, `groups`, `group_members`, `screen_time_hourly`, `pairing_codes` |
| `20261212000002_social_tables.sql` | `friend_requests`, `blocks`, `activities`, `activity_participants`, `impressions`, `reports`, `daily_suggestions` |
| `20261212000003_rls.sql` | RLS pe fiecare tabel, view-ul `public_profiles` |
| `20261212000004_rpc.sql` | `create_pairing_code`, `my_confirm_code`, `confirm_activity_code` (plus `submit_screen_time`, înlocuit de 0006, și `mark_face_verified`, nefolosit acum) |
| `20261212000005_table_grants.sql` | Drepturile pe tabele pentru utilizatorii logați (proiectele Supabase noi nu le mai dau automat); RLS decide în continuare ce rânduri vede fiecare |
| `20261212000006_device_tokens.sql` | Legarea telefonului: `device_tokens`, `pair_device`, `ingest_usage`, `unpair_device`, coduri de 10 minute, limita de 5 coduri greșite |
| `20261212000007_other_apps_by_category.sql` | Primele 10 aplicații cu nume, restul adunate pe categorii |

Datele de screen time le vede doar proprietarul lor. Profilurile altora se citesc din `public_profiles`.

**Migrarea v2 (OC22):**
- `places`: locurile predefinite (tip, program, locație, partener plătit sau public);
- activitățile generate: categorie, format (1 la 1 / grup), minim și maxim de participanți, status `open` → `confirmed` → `verified` sau `cancelled`, termenul de anulare cu 3 ore înainte, opțiunea „doar pentru femei”;
- înscrierea în limita locurilor;
- răspunsurile din chestionarul inițial;
- prietenia doar după o activitate verificată împreună.

## Logica din site

| Modul | Folder | Sarcină |
|---|---|---|
| Profilul de obiceiuri | `web/lib/habits/` | OC23 |
| Scorul activităților și feed-ul zilei | `web/lib/scoring/activity*.ts` | OC25 |
| Generatorul de activități | `web/lib/generator/`, `web/app/api/activities/generate/` | OC26 |
| Șabloanele obicei → activitate | `web/lib/templates/` | OC10, OC27 |
| Trust score-ul | `web/lib/trust/` | OC6, OC32 |

Modulele de logică sunt TypeScript pur, scrise cu teste (Vitest), cu exemplele din [algoritm](algoritm.md) ca oracol.

## Stack

- **Site:** Next.js + Tailwind, PWA, deploy pe Vercel, Vitest
- **Backend:** Supabase (`@supabase/supabase-js`): autentificare cu email, Postgres cu RLS
- **Android:** Kotlin, UsageStatsManager, WorkManager (`androidx.work`)
- **Secrete:** doar în `.env` local; numele variabilelor în `offline-club/.env.example`
