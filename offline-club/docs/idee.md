# Ideea: rețeaua socială care vrea să o închizi

[← Înapoi la README](../README.md)

## Problema

Tinerii își petrec timpul liber pe telefon în loc să-l petreacă cu alți oameni. Asta le aduce:

- **Singurătate:** au mulți urmăritori online, dar puțini prieteni reali cu care să iasă.
- **Timp pierdut:** ore întregi în fiecare zi duse pe scroll și jocuri, din obișnuință, nu pentru că le face plăcere.
- **Un cerc vicios:** te simți singur, așa că stai pe telefon. Stai pe telefon, așa că nu cunoști oameni noi. Și te simți și mai singur.

De ce nu se rezolvă singură:

- **Rețelele sociale sunt făcute să te țină în aplicație.** Mai mult timp înseamnă mai multe reclame, deci platforma nu are niciun interes să te ajute să pleci.
- **Aplicațiile de screen time te lasă singur cu problema.** Îți arată cifre și blochează aplicații, dar nu îți dau o alternativă. Limitele sunt ignorate, iar aplicațiile sunt dezinstalate.
- **Lipsește alternativa offline.** E greu să găsești oameni cu care să faci ceva concret, mai ales după ce te muți într-un oraș nou sau termini școala.

**Ideea centrală:** oamenii nu vor doar „mai puțin telefon”. Vor ceva mai bun în locul lui.

## Soluția

Site-ul are un singur feed, cu activități, nu cu postări sau oameni. Arată 5 activități pe zi, iar fiecare e programată exact în intervalul în care ai sta altfel pe telefon.

Pașii detaliați sunt în [fluxul utilizatorului](flux.md), iar funcționalitățile în [funcționalități](functionalitati.md).

## Deciziile de bază

| Subiect | Decizie |
|---|---|
| Public | Studenți și tineri 18–25 din Cluj; lansare cu bobocii unei singure facultăți |
| Platformă | Site-ul e aplicația; aplicația Android doar colectează date, le trimite în baza de date și trimite notificări |
| Date colectate | Screen time, aplicațiile folosite, categoria lor și orele în care sunt folosite |
| Ce primești | Sugestii de activități, nu de prieteni: 5 pe zi, 1 la 1 sau în grup |
| Cine creează activitățile | Aplicația, automat, din grupuri de oameni cu același obicei în același interval |
| Când participi | Utilizatorul setează intervalul (sau ora maximă) până la care poate sta la activități; se recomandă doar activități în acest interval |
| Dacă nu există activitate potrivită | Primește provocarea „fără telefon”: dacă nu folosește telefonul, a doua zi primește 2 activități în plus (7 în loc de 5) |
| Unde | Locuri predefinite: publice și partenere (cafenele cu board games, parcuri, săli) |
| Când e confirmată | La un minim de participanți; sub minim se anulează cu 3 ore înainte |
| Stil social | Introvertit, la mijloc sau extrovertit; decide proporția dintre activități 1 la 1 și de grup. Se alege din setările profilului și nu apare pe pagina cu activități |
| Gen | M, F sau „prefer să nu spun”; filtru opțional „doar același gen” |
| Verificare activitate | Cod de 4 cifre arătat între participanți |
| Încredere | Trust score din activitățile verificate și din impresii |
| Păreri de la alții | „Impresii”: doar etichete pozitive publice; problemele merg privat la moderare |
| Prieteni | Doar după o activitate verificată. După ce te înscrii la o activitate cu locuri libere, poți invita prieteni |
| Comunicare | Chat de grup legat de activitate, deschis la confirmare și închis la 24 de ore după ea |

## Grupurile țintă

- **Tinerii** care vor mai puțin timp pe telefon și mai multe ieșiri reale, mai ales cei nou mutați în oraș (boboci, tineri angajați).
- **Localurile** (cafenele, baruri, săli): au „ore moarte” în fiecare zi, iar platforma le aduce grupuri exact atunci, prin contact direct cu publicul.

## Concurența

Pe piață există două tipuri de aplicații, iar Offline Club se află între ele:

- **Aplicațiile de screen time** (BePresent, Scrollscore, Opal) îți limitează timpul pe telefon sau te pun să concurezi cu prietenii. Îți iau telefonul și nu-ți dau nimic în loc.
- **Aplicațiile de socializare offline** (Timeleft, Meetup, Bumble BFF) te ajută să cunoști oameni, dar nu au legătură cu obiceiurile tale de pe telefon. Te potrivesc după un test de personalitate sau după interese declarate.

| Aplicație | Ce face | Ce îi lipsește |
|---|---|---|
| [Timeleft](https://apps.apple.com/app/id6466442949) | Cină săptămânală cu 5 necunoscuți, în peste 250 de orașe; peste 4 milioane de utilizatori | Potrivire după un test de personalitate, nu după obiceiuri; nu are legătură cu screen time-ul; cină contra cost, nu activități zilnice |
| [Scrollscore](https://www.producthunt.com/products/scrollscore) | „Strava pentru screen time”: îți postezi scorul zilnic, clasament cu prietenii | Doar cu prieteni pe care îi ai deja, nicio activitate offline |
| [BePresent](https://apps.apple.com/app/id1644737181) | Blocare, gamificare, clasamente, recompense | Te ajută să lași telefonul, dar nu îți dă cu cine să ieși |
| [UseLess](https://apps.apple.com/app/id6755298184) | Prietenii votează dacă primești timp în plus | Bazat pe presiune și rușine |
| [Spontime](https://www.digitaltrends.com/social-media/spontime-social-media-app/) | Rețea socială gândită să o folosești puțin | Nu are legătură cu hobby-uri sau screen time |
| Meetup, Bumble BFF | Găsești oameni și evenimente | Nu le pasă de screen time, te țin în aplicație ca orice rețea |

Cel mai apropiat concurent e **Timeleft**, care a demonstrat că oamenii vor să iasă cu necunoscuți. Aplicațiile de screen time demonstrează că oamenii vor să stea mai puțin pe telefon. Niciuna nu folosește obiceiurile reale de pe telefon ca să creeze activități care să le înlocuiască.

## Prin ce ne diferențiem

1. **Pornim de la obiceiurile reale de pe telefon.** Nu de la ce spui că îți place, ci de la ce faci efectiv: pe ce aplicații stai și la ce ore.
2. **Înlocuim obiceiul, nu îl interzicem.** Cine se joacă pe telefon primește un joc cu oameni reali, nu o blocare.
3. **Venim în momentul potrivit.** Activitatea e propusă exact în intervalul în care ai sta altfel pe telefon.
4. **Te punem cu oameni care au aceeași problemă.** Nu ești singurul care încearcă să se schimbe, deci nu te simți judecat.
5. **Rezultatul se poate măsura.** Vedem câte ore din obiceiul vechi ai înlocuit cu activități reale. Aplicațiile de socializare nu pot arăta așa ceva, iar cele de screen time arată doar cât ai stat mai puțin, nu ce ai făcut în loc.
6. **Format după stilul social:** 1 la 1 sau în grup, pentru introvertiți și extrovertiți.

**Într-o frază:** celelalte aplicații fie îți iau telefonul, fie îți găsesc oameni. Offline Club îți ia exact obiceiul de pe telefon și îl transformă într-o activitate cu oameni.
