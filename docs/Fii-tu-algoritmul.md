# 🎮 Fii tu algoritmul

> **„În ultimele 5 minute v-am profilat comportamentul, am construit o copie a voastră și v-am pus s-o manipulați. Exact asta face TikTok cu voi în fiecare zi, doar că el nu vă spune.”**

Proiect pentru **Hermes Hackathon**, tema **Digital Wellbeing**.
Echipă de 4 · 36 de ore · aplicație web

---

## 📌 Pe scurt

Un joc web în care **joci rolul algoritmului unei rețele sociale**. Ai un utilizator, pe Andrei, și scopul tău e să-l ții cât mai mult în aplicație folosind tactici reale de design adictiv: autoplay, notificări la 2 noaptea, conținut care enervează, streak-uri, FOMO.

**Întorsătura:** la final afli că Andrei a fost construit din **felul în care ai scrollat chiar tu** la începutul jocului. Tacticile care au mers pe el sunt cele la care tu ești vulnerabil. Pleci cu un **profil personal de vulnerabilitate** și un **„antidot”**: setările și obiceiurile concrete care te protejează.

---

## 🧠 De ce contează

- **Învățarea prin rolul manipulatorului funcționează.** Jocul *Bad News* (Universitatea Cambridge) îi pune pe jucători în rolul celor care produc fake news. Un studiu pe 15.000 de participanți a arătat că, după 15 minute de joc, încrederea în știrile false a scăzut în medie cu 21%. Principiul se numește *teoria inoculării*: expunerea la o „doză slabă” a tacticilor te face mai rezistent la ele. **Noi aplicăm același principiu la designul adictiv.**
  [Studiul Cambridge](https://cam.ac.uk/node/206062)
- **E subiectul momentului în UE.** Pe 6 februarie 2026, Comisia Europeană a constatat preliminar că TikTok încalcă Digital Services Act prin design adictiv: infinite scroll, autoplay, notificări push și recomandări foarte personalizate. Tacticile din jocul nostru sunt chiar lista Comisiei.
  [European Parliament Think Tank](https://epthinktank.eu/2026/05/06/addictive-design-on-online-platforms/)
- **Toată lumea știe că social media e adictivă, dar aproape nimeni nu știe *cum*.** Noi nu ținem predici, îi punem pe oameni să vadă mecanismul din interior.

---

## 🎬 Experiența (5–6 minute)

### Actul 1: Calibrarea (~60 de secunde)
Jucătorul vede un feed scurt, tip TikTok sau Reels, cu **30–40 de postări**, și i se spune doar: *„Scrollează cum faci de obicei.”*

Postările sunt din 6 categorii:

| Categorie | Exemple |
|---|---|
| 😂 Umor | meme-uri, fail-uri |
| 😡 Dramă / ceartă | „hot takes”, conflicte, comentarii toxice |
| ✨ Estetic / lifestyle | vacanțe, outfit-uri, „viața perfectă” |
| 👥 Social | „prietenul tău a postat”, story-uri |
| 📚 Educațional | explicații scurte, fapte interesante |
| 🔥 Trend / FOMO | „toată lumea vorbește despre…”, „ultimele locuri” |

**În fundal, fără să-i spunem**, măsurăm:
- cât timp stă pe fiecare postare (dwell time), pe categorii
- ce dă skip foarte repede
- unde încetinește sau se întoarce
- viteza medie de scroll

➡️ Rezultatul e un **profil de afinitate** (câte un scor normalizat pe categorie) și un **indice de susceptibilitate**.

> 🔒 **Confidențialitate:** totul rulează local, în browser. Nicio dată nu pleacă nicăieri. La final îi spunem jucătorului explicit ce am măsurat și de ce.

### Actul 2: Joci algoritmul (~3 minute)
Primești utilizatorul: **„Andrei, 20 de ani, student în sesiune.”** Ai **7 zile** în care să-l ții cât mai mult în aplicație.

- În fiecare zi alegi **2–3 tactici** (cărți).
- Vezi doar **timpul petrecut** și **veniturile din reclame**.
- **Wellbeing-ul lui Andrei e ascuns.** Îl ghicești doar din indicii: jurnalul zilnic, orele de somn, mesajele ignorate, notele.
- Dacă exagerezi, Andrei **își dă seama și șterge aplicația** (churn) și pierzi tot.

Exemplu de jurnal după o zi:
> *„Am stat pe telefon până la 3. Nu știu de ce. Mâine am examen la MAP și n-am deschis cursul.”*

### Actul 3: Întorsătura
Ecranul se oprește:

> ## „Andrei a fost construit din cum ai scrollat tu acum 5 minute.”

Apoi jucătorul vede:
1. **Graficul:** timpul petrecut de Andrei vs. wellbeing-ul lui, zi cu zi
2. **Profilul tău de vulnerabilitate:** de exemplu, *„Ești de 3× mai sensibil la dramă decât la umor. Ai stat cel mai mult pe postările de tip FOMO.”*
3. **Antidotul:** pentru fiecare vulnerabilitate, setarea reală care o oprește + un obicei concret
4. Ce am măsurat în Actul 1 și cum funcționează asta pe platformele reale

---

## ⚙️ Modelul utilizatorului (nucleul tehnic)

### Variabile de stare (valori 0–100)

| Variabilă | Ce reprezintă | Vizibilă pentru jucător? |
|---|---|---|
| `angajament` | cât de prins e în aplicație acum | ✅ (indirect, prin timpul petrecut) |
| `oboseala` | lipsa de somn, epuizare | ⚠️ doar prin indicii |
| `fomo` | frica de a pierde ceva | ⚠️ doar prin indicii |
| `constientizare` | cât își dă seama că e manipulat | ⚠️ doar prin indicii |
| `wellbeing` | starea lui generală | ❌ ascunsă până la final |
| `toleranta[tactica]` | cât de „imun” a devenit la fiecare tactică | ❌ |

Plus `afinitate[categorie]`, preluată din **Actul 1**, care amplifică sau atenuează efectul tacticilor legate de conținut.

### Tactici (cărți)
Valorile sunt orientative și se ajustează la balansare.

| Tactică | Angajament | Oboseală | FOMO | Conștientizare | Wellbeing | Observații |
|---|---|---|---|---|---|---|
| ▶️ Autoplay | ++ | + | | | − | merge pe toată lumea, toleranță rapidă |
| ♾️ Infinite scroll | ++ | + | | | − | |
| 🔔 Notificare la 2 noaptea | + | +++ | + | ++ | −− | puternică, dar ridică mult conștientizarea |
| 😡 Conținut care enervează | +++ × afinitate dramă | + | | + | −− | |
| ✨ „Viața perfectă” a altora | ++ × afinitate estetic | | ++ | | −−− | comparație socială |
| 👥 „Prietenul tău a postat” | ++ × afinitate social | | ++ | | − | |
| 🔥 Streak („nu pierde seria!”) | ++ | | +++ | + | − | crește angajamentul pe termen lung |
| 🎰 Recompensă variabilă (like-uri întârziate) | +++ | | + | | −− | mecanismul păcănelei |
| 📚 Conținut educațional | + × afinitate educațional | | | − | + | singura tactică „bună”, venit mic |
| 🌙 Pauză / „Ai stat destul” | − | −− | − | −− | ++ | folosită în runda etică |

### Reguli
- **Toleranță:** fiecare folosire a aceleiași tactici îi scade efectul (de exemplu, ×0,8 pe zi). Jucătorul e obligat să escaladeze, exact ca platformele reale.
- **Churn:** dacă `constientizare > prag`, Andrei șterge aplicația. Pragul scade când `wellbeing` e mic și `oboseala` e mare: un om epuizat „se trezește” mai ușor.
- **Venituri:** `timp_petrecut × rata_reclame`
- **Final:** după 7 zile (sau la churn) se dezvăluie graficul.

### Finaluri posibile
1. 💰 **„Algoritm de succes”:** venituri mari, Andrei captiv, wellbeing distrus
2. 🚪 **„Churn”:** ai apăsat prea tare și Andrei a plecat
3. ⚖️ **„Echilibru”:** l-ai păstrat fără să-l distrugi (posibil în runda etică)

### Jurnalul lui Andrei
După fiecare zi, starea (JSON) e transformată în 2–3 rânduri la persoana întâi:
- **Varianta A:** un LLM primește starea și scrie jurnalul (mai natural, mai impresionant)
- **Varianta B:** fraze pregătite dinainte, alese după praguri (mai sigur, fără API)
- **Recomandare:** B ca rezervă, A dacă avem timp

---

## 🧰 Stack *(de stabilit)*

Propunere:

| Parte | Opțiune propusă | Alternative |
|---|---|---|
| Frontend | React + Vite + Tailwind | Next.js, HTML/JS simplu |
| Animații | Framer Motion | CSS |
| Grafice | Recharts | Chart.js |
| LLM pentru jurnal | Gemini API sau Claude API | fraze pregătite (fără LLM) |
| Modul clasă (bonus) | Supabase Realtime | Firebase |
| Deploy | Vercel | Netlify, GitHub Pages |

> ⚠️ Cheia API pentru LLM nu se pune în frontend. Folosim o funcție serverless (Vercel / Next.js API route) sau un proxy mic.

---

## ✅ MVP vs. bonus

### MVP (obligatoriu pentru demo)
- [ ] Actul 1: feed de calibrare cu ~30 de postări + tracking local
- [ ] Profil de afinitate calculat din tracking
- [ ] Actul 2: 7 zile, ~8 tactici, motor de simulare, churn
- [ ] Jurnal zilnic (măcar cu fraze pregătite)
- [ ] Actul 3: întorsătura + grafic + profil de vulnerabilitate + antidot
- [ ] Deploy public cu link

### Bonus (dacă rămâne timp)
- [ ] Jurnal generat de LLM
- [ ] Runda 2: „algoritm etic”
- [ ] Clasament „cel mai profitabil algoritm” (pentru stand)
- [ ] **Modul clasă:** profesorul creează o sesiune, elevii intră cu cod (ca la Kahoot), iar profesorul vede profilul agregat al clasei + ghid de discuție
- [ ] Rezultat de share-uit („Sunt vulnerabil la: FOMO 🔥”)

---

## 👥 Împărțirea pe echipă

| Rol | Responsabilități | Cine |
|---|---|---|
| 1. Actul 1 | feed-ul, conținutul postărilor, tracking-ul comportamental, profilul de afinitate | _de completat_ |
| 2. Actul 2 | motorul de simulare, tacticile, balansarea, UI-ul jocului | _de completat_ |
| 3. Actul 3 + AI | întorsătura, grafice, profil de vulnerabilitate, antidot, jurnal (LLM sau fraze) | _de completat_ |
| 4. Design + pitch | identitate vizuală, poveste, testare cu oameni de la alte echipe, prezentarea | _de completat_ |

**Interfața comună** (de stabilit la început, ca să lucrăm în paralel):
```js
// Ieșirea Actului 1 → intrarea Actului 2
profil = {
  afinitate: { umor, drama, estetic, social, educational, fomo }, // 0..1
  susceptibilitate: 0..1,
  vitezaScroll: number
}

// Ieșirea Actului 2 → intrarea Actului 3
istoric = [
  { zi, tacticiFolosite: [...], stare: { angajament, oboseala, fomo, constientizare, wellbeing }, timpPetrecut, venit, jurnal }
]
```

---

## ⏱️ Plan pe 36 de ore (orientativ)

| Interval | Ce facem |
|---|---|
| H0–H2 | stabilim stack-ul, repo-ul, interfața comună, schițe de UI |
| H2–H10 | fiecare își construiește partea, cu date mock |
| H10–H14 | integrare: Actul 1 → 2 → 3 cap-coadă |
| H14–H18 | 😴 somn pe rând (măcar 3–4 ore fiecare) |
| H18–H24 | balansarea jocului + testare cu oameni de la alte echipe |
| H24–H30 | bonusuri (LLM, runda etică, modul clasă) + design final |
| H30–H33 | **feature freeze**, deploy, reparat bug-uri |
| H33–H36 | pitch, slide-uri, **repetiții de demo** |

---

## 🎤 Scenariul de demo (3 minute)

1. **(0:00)** „Cineva din juriu vrea să scrolleze un minut?” Juratul scrollează feed-ul.
2. **(1:00)** „Acum tu ești algoritmul. Uite-l pe Andrei.” Juratul joacă 2–3 zile, noi explicăm tacticile.
3. **(2:00)** Sărim la final, apoi **întorsătura**: „Andrei ești tu.” Arătăm profilul juratului.
4. **(2:30)** Antidotul + impactul: modul clasă pentru școli, legătura cu DSA, teoria inoculării.
5. **(2:50)** Fraza de final.

---

## ❓ Decizii deschise

- [ ] **Stack-ul** (vezi propunerea de mai sus)
- [ ] **LLM-ul** pentru jurnal: Gemini, Claude sau fraze pregătite
- [ ] **Conținutul postărilor** din Actul 1: imagini generate, emoji + text, sau imagini libere de drepturi
- [ ] **Limba jocului:** română, engleză sau ambele
- [ ] **Facem modul clasă** sau ne concentrăm doar pe MVP?
- [ ] **Antidotul:** verificăm pe telefoane reale setările exacte (YouTube, Instagram, TikTok, Android/iOS) înainte de demo
- [ ] Criteriile de jurizare: aliniem pitch-ul la ele

---

## 📚 Surse

- [Bad News: jocul care funcționează ca un „vaccin” împotriva fake news (University of Cambridge)](https://cam.ac.uk/node/206062)
- [Good News about Bad News: Gamified Inoculation (Journal of Cognition, 2020)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6952868)
- [Addictive design on online platforms (European Parliament Think Tank, mai 2026)](https://epthinktank.eu/2026/05/06/addictive-design-on-online-platforms/)
- [Proposed EU Digital Fairness Act targets addictive design (Osborne Clarke, noiembrie 2026)](https://www.osborneclarke.com/insights/proposed-eu-digital-fairness-act-targets-addictive-design-dark-patterns-and-unfair)
