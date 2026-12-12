# Algoritmul: generatorul de activități

[← Înapoi la README](../README.md)

Generatorul rulează o dată pe noapte și creează activitățile pentru următoarele 7 zile, în 4 pași. Screen time-ul decide ce activități îți propunem și când, nu cine e mai bun: nimeni nu e penalizat pentru că stă mult pe telefon.

## Pasul 1: profilul de obiceiuri

- Android știe categoria fiecărei aplicații (`ApplicationInfo.category`: joc, social, video, audio etc.). Aplicațiile cunoscute fără categorie primesc una dintr-o listă proprie (TikTok și Reels → video scurt).
- Categoriile folosite: **jocuri, social media, video scurt, streaming, muzică și podcasturi**.
- Pentru fiecare utilizator se calculează minutele pe categorie în fiecare oră a fiecărei zile din săptămână, ca medie pe ultimele 14 zile. La prima conectare se folosește istoricul pe care îl are telefonul (de obicei 7–10 zile).
- Un **obicei** e o categorie și un interval de 2 ore în care stai în medie peste 45 de minute, în cel puțin 3 zile pe săptămână.
- Pe profil apar maximum 5 obiceiuri, cele mai dese. (OC23 din `TASKS.md` zice 1–3; vezi [întrebările deschise](decizii.md#întrebări-deschise).)
- Fără date de pe telefon, obiceiurile vin din chestionarul inițial.

## Pasul 2: gruparea

Utilizatorii intră în același grup dacă:
- au aceeași categorie de obicei;
- intervalele li se suprapun cu cel puțin o oră (cu o toleranță de ±1 oră);
- au cel puțin o zi comună;
- sunt la cel mult 5 km de un loc predefinit potrivit;
- activitatea se încadrează în intervalul (ora maximă) setat de fiecare;
- filtrul „doar același gen” e respectat.

## Pasul 3: crearea activității

Pentru fiecare grup se alege activitatea care înlocuiește cel mai bine obiceiul:

| Obicei pe telefon | Activitate propusă | Format | Participanți (minim–maxim) |
|---|---|---|---|
| Jocuri | Board games, turneu de ping-pong | Grup | 3–6 |
| Jocuri (introvertiți) | Șah sau un joc de cărți | 1 la 1 | 2 |
| Video scurt (TikTok, Reels, Shorts) | Plimbare de fotografie, atelier de improvizație | Grup | 3–8 |
| Social media | Cafea și conversație, schimb de idei și păreri despre orice | 1 la 1 sau grup mic | 2–4 |
| Streaming (Netflix, YouTube) | Seară de film urmată de discuție | Grup | 4–10 |
| Muzică și podcasturi | Karaoke, jam session, concert local | Grup | 3–8 |

- **Ora** e începutul intervalului comun, rotunjită la :00 sau :30.
- **Locul** e cel mai apropiat loc predefinit de centrul grupului, deschis la acea oră și potrivit activității.
- **Varianta** se alege după hobby-urile participanților: un grup de „video scurt” pasionat de sport primește o tură de baschet, nu un atelier de improvizație.
- Prima activitate cu oameni noi e mereu într-un loc public. După ora 22:00 se creează doar activități de grup.

## Pasul 4: ce activități vede fiecare

Fiecare activitate primește, pentru fiecare utilizator, un scor între 0 și 1:

```
Scor = 0,40·O + 0,20·H + 0,15·D + 0,15·S + 0,10·M
```

| Componentă | Ce măsoară | Cum se calculează (0 la 1) |
|---|---|---|
| O, obicei | Cât din intervalul tău problematic acoperă activitatea | Suprapunerea orelor, doar pentru categoria obiceiului tău |
| H, hobby | Dacă activitatea ține de hobby-urile tale | 1 dacă da, 0,5 dacă e înrudită, 0 altfel |
| D, distanță | Cât de aproape e locul | 1 − km / 5 |
| S, stil social | Dacă formatul ți se potrivește | 1 dacă se potrivește stilului tău, 0,5 altfel |
| M, minim | Cât de aproape e activitatea de numărul minim | 1 dacă mai lipsește un singur om, ca să fie confirmată |

Cele 5 activități zilnice combină cele două formate după stilul social, așa că fiecare vede mereu din ambele:

| Stil social | 1 la 1 | Grup |
|---|---|---|
| Introvertit | 3 | 2, grupuri de maximum 4 oameni |
| La mijloc | 2 | 3 |
| Extrovertit | 1 | 4 |

Reguli care îi protejează pe toți:

- **Cine stă puțin pe telefon** sau nu are încă date primește activități după hobby-uri și se poate înscrie la orice activitate. Nu e dezavantajat.
- **Cine stă peste 4 ore pe zi** primește și o notificare la începutul intervalului problematic, cu activitatea cu scorul cel mai mare (bonus).
- **Activitățile care mai au nevoie de un om** urcă în feed (componenta M), ca să fie anulate cât mai puține.
- **Dacă nu există nicio activitate potrivită**, utilizatorul primește [provocarea „fără telefon”](flux.md#4-provocarea-fără-telefon).

## Exemplu: ce vede Andrei

Andrei se joacă pe telefon de luni până joi, între 18:00 și 20:00, în medie 1h 40min. Îi plac board games-urile, iar stilul lui e „la mijloc”. Alți 5 utilizatori au același obicei între 17:30 și 20:30, la cel mult 3 km de o cafenea cu board games.

| Activitate | O | H | D | S | M | Scor |
|---|---|---|---|---|---|---|
| Board games, joi 18:30, cafenea la 0,8 km, 2 din 3 locuri minime ocupate | 1 | 1 | 0,84 | 1 | 1 | **0,98** |
| Șah 1 la 1, marți 18:00, în parc la 0,5 km | 0,80 | 0,50 | 0,90 | 1 | 0 | **0,71** |
| Seară de film, vineri 20:00, la 2 km | 0 | 0,50 | 0,60 | 1 | 0,50 | **0,39** |

Board games iese prima pentru că înlocuiește exact obiceiul lui, la ora lui, și mai are nevoie de un singur om ca să fie confirmată. Seara de film apare mai jos, pentru că nu atinge niciun obicei al lui.

Ponderile sunt un punct de pornire și se pot ajusta după testare.

## Trust score-ul

Fiecare utilizator are un scor de încredere între 0 și 100. Pe card apare doar nivelul, nu cifra.

| Ce îl schimbă | Puncte |
|---|---|
| Fiecare activitate verificată | +5, maximum 30 |
| Fiecare impresie pozitivă | +3, maximum 20 |
| Cont mai vechi de 30 de zile și activ în ultimele 30 de zile | +10 |
| Retragere anunțată cu mai puțin de 3 ore înainte de o activitate confirmată (dar înainte de început) | −5 |
| Absență neanunțată de la o activitate confirmată | −15 |
| Raport confirmat de moderare | −25; două rapoarte confirmate suspendă contul |

Niveluri: **Nou** (0–29), **Verificat** (30–59), **De încredere** (60–84), **Membru activ social** (85–100).

> ⚠️ De rezolvat: fără verificarea facială, maximul care se poate obține e 60 (30 + 20 + 10), deci nivelurile de sus nu se pot atinge. Vezi [întrebările deschise](decizii.md#întrebări-deschise).

### Când vine o singură persoană

Dacă la o activitate se prezintă un singur utilizator, el nu are de la cine să ia codul de confirmare. În acest caz poate raporta ceilalți participanți și poate cere suspendarea activității, ca să nu piardă puncte.

Dacă un utilizator are 2 activități suspendate din cauza lui în mai puțin de 7 zile, primește interdicție de a participa la activități timp de 7 zile. Asta se aplică doar dacă cel care a venit poate demonstra că a fost prezent la locație, iar celălalt nu.
