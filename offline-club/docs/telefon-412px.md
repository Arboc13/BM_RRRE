# Site-ul pe ecran de telefon (412 px)

[← Înapoi la README](../README.md)

13 decembrie 2026, task OC65. Ținta e aplicația Android din OC64: site-ul (https://outthere-three.vercel.app) într-un WebView pe un Samsung A56, adică 412 × 915 px CSS, DPR 2,625.

## Cum am verificat

- Chrome DevTools cu emulare de telefon: 412 × 915, DPR 2,625, mobile + touch, user agent de WebView Android.
- Pe fiecare pagină: capturi de ecran, apoi un script care caută depășirea pe orizontală (`scrollWidth > innerWidth`), elementele cu `right > innerWidth`, butoanele și linkurile mai mici de 40 px, textul sub 12 px, elementele `fixed`/`sticky` și linkurile `target=_blank`.
- **Verificate în browser:** `/`, `/login`, `/signup`, `/demo`, `/demo2`, `/demo3`, `/tema`. `/tema` folosește `SiteHeader` și `HamsterNote` reale, deci bara de sus a paginilor cu cont e verificată tot aici.
- **Din cod, neverificate în browser:** `/onboarding`, `/feed`, `/activity`, `/activity/<id>`, `/provocare`, `/magazin`, `/profile`, `/panou`, `/impressions/<id>`, `/conectare`. Browserul nu avea sesiune și n-am creat cont. Am citit `app/<pagină>/**` și `app/_ui/**` și am căutat lățimi fixe, `min-w-`, grile late, tabele, rânduri fără `flex-wrap` și interacțiuni doar pe hover.
- Nicio pagină publică nu depășește 412 px pe orizontală (`scrollWidth` = 412 peste tot). Problemele sunt conținutul ascuns în rânduri care se derulează, interacțiunile doar pe hover și butoanele mici.

## Rezumat

| Pagina | Problema | Gravitate | Fișier | Owner | Reparația propusă |
|---|---|---|---|---|---|
| toate paginile cu cont (verificat pe `/tema`) | Bara de sus: logo + 5 linkuri + „Ieși” nu încap. Se văd doar „Azi” și „Activitățile mele”; „Panou”, „Profil” și „Telefon” sunt în afara ecranului (x = 461 și 540 px), într-un `overflow-x-auto` fără niciun semn că se poate derula (pe Android bara de derulare nu se vede) | mare | `app/_ui/SiteHeader.tsx` | Darius (OC60) | Sub `sm`, navigația pe un rând separat: `flex-wrap` pe container, `order-last w-full` pe `<nav>`. Sau etichete scurte („Ale mele”, „Telefon” → iconiță). Fără schimbări pe desktop |
| `/provocare`, `/magazin` | 404 pe site-ul publicat, deși paginile sunt în `main` (OC41, OC50). Site-ul de pe Vercel e în urma lui `main` | mare | deploy Vercel | liber | Redeploy din `main` înainte de demo, apoi verificat din nou |
| `/panou` | Harta săptămânii are `min-w-[34rem]` (544 px) și se derulează în card. Valorile apar doar în tooltip pe hover. Butoanele zilelor au ~20 px înălțime | medie | `app/panou/charts.tsx` | liber | Tap pe celulă = tooltip (`onClick` setează `hover`), `py-2` pe butoanele zilelor, sub `sm` harta pe 3 ore/coloană (8 coloane, ca în tabel) |
| `/panou` | `HourBars`: minutele pe oră apar doar pe hover | medie | `app/panou/charts.tsx` | liber | Același `onClick` ca la hover, sau valoarea orei selectate afișată sub grafic |
| `/profile` | Tabelul „Când stai pe telefon” are 24 de coloane × `min-w-4`, adică ~460 px. Se derulează în card, iar valorile sunt doar în `title` (hover) | medie | `app/profile/OwnProfile.tsx` | Darius (OC60) | Sub `sm`: celule fără `min-w-4` (încap 24 × ~12 px) și etichetele orelor din 6 în 6 |
| `/magazin` | Proba (hamsterul îmbrăcat cu obiectul) se schimbă pe hover, dar pe telefon hamsterul mare e sus, deasupra listei, și nu se vede când apeși un obiect | medie | `app/magazin/ShopView.tsx` | liber | Sub `lg`, avatarul `sticky top-20` mic (~96 px) deasupra listei, sau tap pe obiect = probă + scroll la avatar |
| `/demo3` | Navigația demo-ului e tăiată: „Locuri” se vede pe jumătate, „Cum funcționează” e în afara ecranului (x = 505 px). Mai apare încă numele „Offline Club” | medie | `app/demo3/DemoV3.tsx` | liber | Același tratament ca la `SiteHeader` (rând separat sub `sm`), „OutThere” în loc de „Offline Club” |
| `/tema` | Toast-ul `HamsterNote` (`fixed bottom-4 right-4`, 134 px înălțime) acoperă partea de jos a ecranului, peste text | mică | `app/_ui/HamsterNote.tsx` | liber | Pe telefon `inset-x-3 bottom-3` și hamsterul mai mic (`h-16`), sau dispare singur după câteva secunde. Azi e folosit doar în `/tema` |
| `/login`, `/signup` | Linkul „Creează unul” / „Intră în cont” are 19 px înălțime | mică | `app/(auth)/AuthForm.tsx` | Darius (OC54) | `inline-block py-3` pe link |
| `/` | „Intră în cont” din colț are 36 px | mică | `app/_ui/HomeActions.tsx` | liber | `py-3` (44 px) |
| toate paginile cu cont | Linkurile din bară au 32 px înălțime, „Ieși” 36 px | mică | `app/_ui/SiteHeader.tsx` | Darius (OC60) | `py-2.5` pe linkuri și pe buton, în același PR cu rândul separat |
| `/activity/<id>` | Linkurile „SMS” și „WhatsApp” sunt text de 12 px în mijlocul unei propoziții, greu de apăsat (din cod) | mică | `app/activity/[id]/SafetyBox.tsx` | liber | Două butoane secundare, unul lângă altul, cu `flex-wrap` |
| `/tema`, toate cu cont | Butonul de închidere din `HamsterNote` are 32 × 32 px | mică | `app/_ui/HamsterNote.tsx` | liber | `h-11 w-11` |
| `/demo`, `/demo2`, `/demo3` | Butoanele „Introvertit / La mijloc / Extrovertit” au 28–32 px, butoanele de pe carduri 36–38 px | mică | `app/demo/**`, `app/demo2/**`, `app/demo3/**` | liber | `py-2.5`. Doar dacă demo-urile se arată pe telefon |
| `/`, `/panou`, `/feed`, `/activity/<id>`, `/profile` | Text de 10–11 px: orele din graficul de pe prima pagină, axele din `/panou`, insignele „partener”, statusul din feed, „din telefon” pe profil | mică | `app/page.tsx`, `app/panou/charts.tsx`, `app/activity/[id]/ActivityView.tsx`, `app/feed/FeedView.tsx`, `app/profile/OwnProfile.tsx` | liber, Darius (OC60) pentru `ActivityView`/`OwnProfile` | Minim `text-xs` (12 px) unde e text de citit. La axe și insigne se poate lăsa așa |

Din cod, fără probleme evidente la 412 px: `/onboarding` (o coloană sub `lg`, pașii în card, locația opțională), `/feed` (o coloană sub `lg`), `/activity` și `/activity/<id>` (grilele trec la o coloană, antetul are `min-h-[19rem]`), `/conectare` (`sm:grid-cols-3`, butoanele `sm:flex-row`), `/impressions/<id>` și dialogul din `/provocare` (se deschide de jos, `sm:flex-row`). Toate trebuie totuși deschise o dată pe telefon cu un cont de test.

## În WebView

- **Linkul de confirmare a emailului** (`emailRedirectTo` din `app/(auth)/AuthForm.tsx`, Darius OC54) se deschide din aplicația de mail în browserul telefonului, nu în aplicația noastră. Contul se confirmă, dar sesiunea rămâne în browser, iar în aplicație omul trebuie să intre din nou în cont. Variante: un text după sign-up („După confirmare, revino în aplicație și intră în cont”), App Links pe `outthere-three.vercel.app/login` (intent-filter + `assetlinks.json`), sau cod OTP în loc de link. Pentru demo e de ajuns textul.
- **Locația** (`navigator.geolocation` în `app/onboarding/OnboardingForm.tsx`): aplicația din OC64 nu cere permisiunea, deci butonul „Folosește locația mea” dă „Nu am putut afla locația” sau „Nu ai dat acces”. Onboarding-ul merge și fără ea (câmpul e opțional), dar butonul ar putea fi ascuns în WebView, după user agent sau după un flag pus de aplicație.
- **`navigator.share`** (`SafetyBox.tsx`): în WebView de obicei nu există, așa că se copiază textul în clipboard (fallback deja făcut). Linkurile `sms:` și `https://wa.me/` trebuie trimise de OC64 în afara aplicației (`shouldOverrideUrlLoading` → `Intent`), altfel `sms:` dă `ERR_UNKNOWN_URL_SCHEME`.
- **`target=_blank`**: „Deschide în Google Maps” (`ActivityView.tsx`) și WhatsApp. WebView-ul ignoră filele noi și ar deschide linkul în aceeași fereastră, peste site. OC64 deschide hosturile externe în afara aplicației, deci de verificat pe telefon că ambele ajung în Maps și în WhatsApp.
- **Hover**: tooltip-urile din `/panou` și `/profile` și proba din `/magazin` (vezi tabelul). Pe touch, `mouseenter` vine doar la tap și rămâne „lipit”.
- **Bara de sus sticky** are 77 px. Pe un ecran de 915 px e în regulă, dar cu tastatura deschisă pe formulare (`/onboarding`, `/login`) rămân ~400 px vizibili. Nu e nevoie de o schimbare acum.
- `viewport` e setat corect (`width=device-width`, `initialScale: 1` în `app/layout.tsx`), iar `themeColor` `#1e3d30` poate fi refolosit pentru bara de stare a aplicației.

## Task-uri propuse

1. **Darius, după OC60:** `SiteHeader.tsx` cu navigația pe rând separat sub `sm` și linkuri de 44 px; heatmap-ul din `OwnProfile.tsx` fără derulare la 412 px. Un singur PR, ~40 de linii.
2. **Darius, după OC54:** linkul dintre login și cont nou mai înalt; textul „revino în aplicație” după sign-up, în `AuthForm.tsx`.
3. **Vasile, fișiere libere:**
   - redeploy pe Vercel din `main` (`/provocare`, `/magazin`);
   - `panou/charts.tsx`: tap în loc de hover, butoane mai înalte;
   - `magazin/ShopView.tsx`: proba vizibilă pe telefon;
   - `_ui/HamsterNote.tsx`: toast pe toată lățimea, buton de închidere de 44 px;
   - `_ui/HomeActions.tsx`: linkul din colț de 44 px;
   - `activity/[id]/SafetyBox.tsx`: SMS și WhatsApp ca butoane.

   Toate fără schimbări pe desktop, un PR sub 300 de linii.
4. **Vasile, în OC64:** `sms:`, `wa.me` și Google Maps deschise în afara aplicației, verificate pe A56.
5. **Opțional, liber:** `demo3/DemoV3.tsx` cu navigația pe două rânduri și „OutThere”; text de minim 12 px unde e de citit.
