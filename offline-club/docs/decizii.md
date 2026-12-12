# Decizii

[← Înapoi la README](../README.md)

Aici trecem orice hotărâre despre proiect, cu data. Cea mai nouă sus.

## Jurnal

### 12 decembrie 2026
- **Numele produsului devine OutThere**, cu un hamster ca logo și mascotă: pe site (OC39) și în aplicația Android (OC48). În repo rămâne numele de lucru, Offline Club.
- **Hamsterul revine, cu bănuți și magazin** (OC49, OC50): bănuții se câștigă doar din ce faci offline (activitate verificată, prima întâlnire cu cineva, impresie primită, o săptămână cu o ieșire, mai puțin timp pe telefon decât săptămâna trecută), iar cu ei cumperi haine și accesorii pentru hamster. Schimbă decizia de mai jos „fără hamster”.
- **Aplicația Android are un applicationId nou, `ro.outthere.collector`** (OC48): se instalează ca aplicație nouă, alături de cea veche, și telefonul trebuie conectat din nou cu un cod.
- **Legarea telefonului după documentul lui Mihael ([autentificare](autentificare-offline-club.md)), dar fără Edge Functions:** codul de pe site e valabil 10 minute și merge o singură dată; telefonul primește un token de dispozitiv (pe server doar hash-ul); upload-ul orar folosește tokenul; maximum 5 coduri greșite pe IP la 15 minute. Totul în funcții Postgres (`pair_device`, `ingest_usage`, `unpair_device`), fără server separat și fără pachete noi. Tokenul stă în spațiul privat al aplicației, nu în EncryptedSharedPreferences (ar fi fost o dependență nouă).
- **Datele de pe telefon:** primele 10 aplicații din fiecare trimitere se păstrează cu nume, restul se adună pe categorii fără nume. Totalul pe zi de pe site e egal cu cel de pe telefon (verificat: 1 h 3 min pe ambele).
- **Sesiunea pe site** rămâne în browser (`supabase-js`); `@supabase/ssr` nu e necesar acum.
- **Lista de funcționalități aprobată de echipă** (3 din 4), pornind de la documentul lui Darius: site-ul e produsul (layout lat, merge și pe telefon), aplicația Android doar strânge date. Fără verificare facială, fără login cu Google, fără hamster (_schimbat:_ hamsterul revine cu bănuți și magazin, vezi mai sus), fără pilot. Modelul vizual și formulele sunt în `/demo3` (OC31). Detalii în secțiunea respectivă din [`TASKS.md`](../../TASKS.md).
- **Feed-ul de persoane (OC9) e înlocuit de feed-ul de activități** (OC28).
- **Aplicația Android e doar pentru demo-ul live pe un telefon**, scrisă de la zero; aprobat de Matei.
- **Verificarea facială a fost scoasă** din MVP, din trust score și din măsurile de siguranță.
- **Autentificare doar cu email** (fără Google).
- **iPhone-ul nu e în MVP:** rămânem pe Android. Importul din screenshot rămâne doar ca bonus (OC19).
- **Publicul e din Cluj.**
- **Intervalul de disponibilitate:** fiecare utilizator setează până la ce oră poate participa la activități; se recomandă doar activități în acel interval.
- **Provocarea „fără telefon”:** dacă stai pe telefon după ora maximă sau nu ai nicio activitate potrivită, primești o provocare; dacă reușești, a doua zi ai 7 activități în loc de 5. În demo, simulată cu un buton.
- **Gen:** se adaugă opțiunea „prefer să nu spun”.
- **Stilul social** se alege din setările profilului și nu apare pe pagina cu activități.
- **Feed:** se vede câte o activitate pe ecran, cu navigare între ele.
- **Înscriere:** se adaugă butoanele „invită prieteni” (dacă mai sunt locuri) și „retrage-te”.
- **Animație cu timpul câștigat** la fiecare deschidere a site-ului.
- **Profilul de obiceiuri:** maximum 5 obiceiuri afișate; profilul se formează imediat din istoricul de 7–10 zile al telefonului; se adaugă un chestionar inițial.
- **Trust score:** dispare punctajul pentru verificarea facială; „cont mai vechi de 30 de zile” cere și activitate în ultimele 30 de zile; se adaugă −5 pentru retragere târzie; nivelul de sus se numește „Membru activ social”; regulă nouă pentru activitățile la care vine o singură persoană.
- **Aplicația Android:** se adaugă butonul de deconectare și notificările cu buton de pornire/oprire.
- **Modelul de business:** comision de la local pentru fiecare vizită confirmată cu codul de 4 cifre, plus bilete la activitățile cu plată, sponsorizări și promovare plătită; gratuit pentru utilizatori.

### 11 decembrie 2026
- **Ideea aleasă: Offline Club** (propusă de Darius).
- Stack: Next.js + Tailwind pe Vercel, Supabase, Kotlin pentru Android, un singur repo cu `web/` și `android/`.

## Întrebări deschise

- [x] **Interval sau oră maximă?** Ideea vorbește de „un interval orar” în care utilizatorul poate participa, iar fluxul de „ora maximă” (20:00, 22:00 sau 24:00). _Rezolvat în cod:_ ora maximă, 20, 22 sau 24 (`profiles.max_activity_hour`, migrarea 0008).
- [ ] **14 zile sau 7–10 zile?** Algoritmul face media pe 14 zile, dar telefonul trimite la conectare doar 7–10 zile. Propunere: media pe datele disponibile, maximum 14 zile.
- [ ] **Trust score-ul nu mai ajunge la 100.** Fără verificarea facială, maximul e 60 (30 + 20 + 10), deci nivelurile „De încredere” și „Membru activ social” nu se pot atinge. Trebuie recalibrate punctele sau pragurile.
- [ ] **Numele ultimului nivel de încredere:** documentul lui Darius zice „Membru activ social”, OC6 din `TASKS.md` zice „Membru de bază”.
- [x] **Câte obiceiuri pe profil?** Documentul lui Darius zice maximum 5, OC23 din `TASKS.md` zice 1–3. _Rezolvat:_ în `main` sunt maximum 3 (`MAX_HABITS` în `web/lib/habits/detect.ts`); OC43 le duce la 5.
- [ ] **Pitch-ul fără pilot:** fraza „X dintre voi stați pe telefon între 18:00 și 20:00” nu mai are cifră reală. O înlocuim cu un sondaj rapid în sală („ridicați mâna dacă…”) sau o scoatem.
- [ ] **Cum dovedește cineva că a fost la locație** (pentru regula cu interdicția de 7 zile)? Geolocalizare la momentul activității?
- [x] **„Trimite unui prieten unde sunt”** e în măsurile de siguranță, dar nu și în lista de funcționalități. E în MVP sau doar în pitch? _Rezolvat:_ e în MVP, pe pagina activității (`web/app/activity/[id]/SafetyBox.tsx`).
- [ ] **Cine poate intra la „activități doar pentru femei”**, dacă utilizatorul a ales „prefer să nu spun”?
- [ ] **Cifrele din pitch** au nevoie de surse.
