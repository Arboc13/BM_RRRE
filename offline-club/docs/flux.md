# Fluxul utilizatorului

[← Înapoi la README](../README.md)

## 1. Configurarea contului (o singură dată)

1. **Creează cont pe site** (autentificare cu email): hobby-uri, oraș, gen, stil social și ora maximă până la care poate sta la activități (20:00, 22:00 sau 24:00). Poate completa și un chestionar inițial despre obiceiuri.
2. **Instalează aplicația Android** și introduce codul de conectare de 6 caractere afișat pe site.
3. **Dă acces la datele de utilizare** (Usage Access) și acceptă scutirea de la optimizarea bateriei, o singură dată. Aplicația nu cere acces la notificări.

## 2. În fundal (automat)

1. **La prima conectare**, aplicația Android trimite și istoricul pe care telefonul îl păstrează deja: ultimele 7 zile, oră cu oră (`Sync.kt`).
2. **Profilul de obiceiuri** se formează imediat din acest istoric, de exemplu „Jocuri, luni–joi, 15:00–17:00”, deci utilizatorul primește activități încă din prima zi.
3. **De atunci**, aplicația trimite în fiecare oră aplicația, categoria ei și minutele folosite. Datele ajung în baza de date: doar statistici, fără conținut.
4. **Generatorul** rulează în fiecare noapte: grupează oamenii cu același obicei și creează activitățile. Profilul devine tot mai precis pe măsură ce se adună date noi. Detalii în [algoritm](algoritm.md). _Planificat (OC26), nefăcut: acum activitățile vin din intervalele săptămânale din `supabase/seed_v2.sql`._

## 3. În aplicație

1. **La deschidere:** o animație scurtă arată timpul câștigat până acum în activități sociale în loc de telefon (ore și minute, cu cifrele animate). _Vine cu OC41._
2. **Feed:** 5 activități pe zi, fiecare la ora unui obicei al tău și înainte de ora ta maximă. Se vede câte o activitate pe ecran, iar utilizatorul navighează între ele.
3. **Te înscrii** la o activitate și vezi locul, ora și câte locuri sunt ocupate. Dacă mai sunt locuri, poți **invita prieteni** (_vine cu OC42_). Te poți și **retrage** dacă te răzgândești.
4. **Minim atins?**
   - **Da:** activitatea e confirmată și se deschide chatul de grup (_bonus OC16, nefăcut_).
   - **Nu:** se anulează cu 3 ore înainte și primești altă propunere (_acum doar se anulează; propunerea nouă nu e făcută_).
5. **Vă întâlniți** și confirmați cu codul de 4 cifre.
6. **După activitate:** impresii, opțiunea „adaugă ca prieten” (_butonul vine cu OC42_) și timpul câștigat pe profil.
7. A doua zi primești din nou 5 activități.

```mermaid
flowchart TD
    A[Feed: 5 activități pe zi] --> B[Te înscrii la o activitate]
    B --> C{Minim atins?}
    C -- nu --> D[Anulată cu 3 ore înainte<br/>doar se anulează]
    D --> A
    C -- da --> E[Activitate confirmată<br/>chat: bonus, nefăcut]
    E --> F[Vă întâlniți<br/>confirmați cu codul de 4 cifre]
    F --> G[Impresii, prieteni, timp câștigat]
    G --> A
```

## 4. Provocarea „fără telefon”

_Nu e în `main`: vine cu OC41 (pagina `/provocare` și butonul de simulare). În OC41 provocarea apare pe site, nu ca notificare pe telefon._

Activitățile nu se mută la alte ore. Provocarea apare în două situații:

- utilizatorul stă pe telefon **după ora lui maximă**;
- în intervalul lui problematic **nu există nicio activitate** disponibilă (de exemplu, nu se potrivește nicio activitate cu hobby-urile lui).

1. Aplicația de pe telefon afișează o notificare pop-up: „Accepți provocarea? Nu folosi telefonul până la [sfârșitul intervalului / mâine la 7:00] și primești 2 activități în plus mâine.” Butoane: **Accept** / **Nu acum**.
2. Dacă intervalul e după ora maximă, provocarea durează până a doua zi dimineață. Dacă e în timpul zilei, durează până la sfârșitul intervalului.
3. Aplicația verifică dacă telefonul a fost folosit în acest timp, cu o toleranță de câteva minute pentru alarmă sau un mesaj urgent.
4. **Dacă reușește**, a doua zi primește 7 activități în loc de 5.

Provocarea e opțională: utilizatorul o poate accepta sau refuza de fiecare dată. **Pentru demo** avem un buton care simulează apariția provocării.

```mermaid
flowchart TD
    A{Stă pe telefon după ora maximă<br/>sau nu există activitate în interval?} -- da --> B[Notificare pop-up:<br/>accepți provocarea?]
    B -- nu acum --> C[Nicio schimbare]
    B -- accept --> D[Fără telefon până la sfârșitul intervalului<br/>sau până dimineață]
    D --> E{A reușit?}
    E -- da --> F[Mâine: 7 activități în loc de 5]
    E -- nu --> C
```
