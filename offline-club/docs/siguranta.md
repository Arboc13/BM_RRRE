# Siguranță și etică

[← Înapoi la README](../README.md)

Oamenii se întâlnesc cu necunoscuți, deci siguranța e o funcționalitate de bază, nu un detaliu. Faptul că aplicația propune activități, nu persoane, ajută: nimeni nu e ales sau respins individual, iar majoritatea activităților sunt în grup, în locuri predefinite.

## Măsuri

- **Înainte:** filtru „doar același gen”, activități doar pentru femei, nivelul de încredere al participanților vizibil pe card. Activitățile doar pentru femei sunt deja impuse în baza de date; filtrul „doar același gen” e acum doar o setare și îl impune OC53 (la carduri și la înscriere).
- **Locuri predefinite:** doar locuri publice sau partenere, verificate de echipă. Prima activitate cu oameni noi e mereu într-un loc public. După ora 22:00 se creează doar activități de grup.
- **În timpul activității:** butonul „Trimite unui prieten unde sunt” trimite locul și ora unei persoane de încredere, iar după ora stabilită site-ul întreabă „Totul a fost în regulă?”.
- **După:** impresii pozitive publice, raportare și blocare private. Rapoartele scad trust score-ul doar după ce le confirmă moderarea. Nu avem încă un instrument de moderare: un raport se confirmă manual, în baza de date (`reports.status`).

## Riscuri

| Risc | Cum îl rezolvăm |
|---|---|
| Profiluri false | Trust score construit din activități verificate și impresii; moderare pentru rapoarte. În viitor: verificare cu buletinul printr-un furnizor specializat |
| Impresiile devin un sistem de notare a oamenilor | Fără stele și fără note. Doar etichete pozitive publice; problemele merg privat la moderare |
| Cine stă mult pe telefon se simte judecat | Profilul arată obiceiurile doar persoanei respective. Pe card apare doar „în loc de 2 ore de jocuri”, pentru tine, nu și pentru ceilalți |
| Cine stă puțin pe telefon e dezavantajat | Primește activități după hobby-uri și se poate înscrie la orice activitate |
| Datele de pe telefon sunt personale | Pe server ajung, pe fiecare oră, aplicațiile folosite (numele pachetului), categoria și minutele. Se păstrează cu nume primele 10 aplicații din fiecare trimitere; restul se adună pe categorii, fără nume (migrarea 0007). Fără conținut și fără mesaje. Datele le vede doar utilizatorul, pe `/panou`; nu apar pe profilul public și nici pe cardurile văzute de alții. Acord explicit, conform GDPR. Utilizatorul poate deconecta telefonul și șterge datele oricând |
| Activități anulate des | Minim de participanți mic (2–4), iar activitățile aproape de minim urcă în feed |
| Absențe | O absență neanunțată scade trust score-ul cu 15 puncte; o retragere târzie, cu 5. Acum −5 apare doar când îți vezi propriul profil; OC43 mută regula în baza de date |
| Aplicația devine și ea o capcană de timp | 5 activități pe zi, fără like-uri și fără feed de oameni. Chatul care se închide după activitate e bonus (OC16), nefăcut |
