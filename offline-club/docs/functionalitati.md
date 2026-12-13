# Funcționalități

[← Înapoi la README](../README.md)

În timpul hackathonului construim site-ul și aplicația Android care colectează datele. Restul viziunii apare doar în pitch.

## MVP

| Funcționalitate | Detalii |
|---|---|
| Cont și profil | Autentificare cu email. Hobby-uri, oraș, gen (M, F sau „prefer să nu spun”), stil social, ora maximă pentru activități. Pe profil apar și etichetele primite de la alții după activități |
| Aplicația Android colector | Conectare cu cod de 6 caractere, trimiterea istoricului la prima conectare, job orar în fundal (aplicație, categorie, oră, minute), buton de deconectare |
| Profilul de obiceiuri | Generat din statisticile de pe telefon plus un chestionar inițial. Afișat pe site ca statistică frumoasă, nu monotonă: „Jocuri, luni–joi, 18:00–20:00”. Maximum 5 obiceiuri, cele mai dese; ideal 1–2 intervale pe zi în care „se pierde timpul”. _În `main`: maximum 3; 5 vin cu OC43._ |
| Generatorul de activități | Grupează oamenii cu același obicei și creează activități ([algoritm](algoritm.md)). _Planificat (OC26); acum activitățile vin din `seed_v2.sql`._ |
| Lista de locuri predefinite | 15–20 de locuri reale din Cluj, cu tipul de activitate și programul. În viziune: localuri partenere care plătesc pentru promovare |
| Feed cu 5 activități pe zi | O singură activitate pe ecran, cu navigare între ele. Proporția 1 la 1 / grup după stilul social |
| Înscriere și retragere | Minim de participanți, confirmare automată, anulare cu 3 ore înainte dacă nu se adună; buton de retragere |
| Invită prieteni | După ce te înscrii, dacă mai sunt locuri, poți invita din lista ta de prieteni. _Vine cu OC42._ |
| Confirmarea activității cu cod de 4 cifre | Activitatea devine verificată |
| Trust score, insigne și timpul câștigat | Pe profil și pe cardurile activităților |
| Animația cu timpul câștigat | La fiecare deschidere: o animație scurtă cu orele și minutele câștigate, cifrele animate. _Vine cu OC41._ |
| Impresii și „adaugă ca prieten” | După activitate: etichete pozitive publice, raportare privată. _Butonul „adaugă ca prieten” vine cu OC42._ |
| Filtru „doar același gen” | Opțiune în setări, plus activități doar pentru femei. _Filtrul e impus la carduri și la înscriere de OC53._ |
| Provocarea „fără telefon” | Dacă stai pe telefon după ora maximă sau nu ai nicio activitate potrivită: dacă nu folosești telefonul, primești a doua zi 2 activități în plus. În demo, simulată cu un buton ([flux](flux.md#4-provocarea-fără-telefon)). _Vine cu OC41._ |

## Bonus

| Funcționalitate | Detalii |
|---|---|
| Chat de grup legat de activitate | Se deschide la confirmare, se închide la 24 de ore după |
| Notificări de pe telefon | Aplicația Android primește de la server și afișează notificări: remindere de activități, începutul unui interval problematic. La apăsare, deschid site-ul. Se pot opri din aplicație. În demo, simulate cu un buton |
| Notificare la începutul intervalului problematic | Pentru cei cu peste 4 ore pe zi pe telefon, cu activitatea cu scorul cel mai mare |

## Doar în pitch (viziune)

| Funcționalitate | Detalii |
|---|---|
| Ora Offline | O seară pe săptămână, aleasă după când dau cei mai mulți scroll în oraș, cu activități pentru toți membrii |
| Parteneriate cu locurile | Comision pentru fiecare vizită confirmată cu codul de 4 cifre, promovare plătită în generator, reduceri pentru activitățile verificate |
| Lansare prin facultăți | Începem cu bobocii unei facultăți, apoi orașul |
| Verificare cu buletinul | Printr-un furnizor specializat (de exemplu, Veriff sau Onfido) |
| iPhone | Apple nu permite citirea automată a datelor de utilizare; în MVP suntem doar pe Android |
