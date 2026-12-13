# OutThere: colectorul Android

Aplicația de telefon doar strânge date: în fiecare oră trimite pe site ce aplicații ai folosit, din ce categorie, în ce oră și câte minute. Nu are feed și nu arată nimic altceva. E făcută pentru demo-ul live, pe un singur telefon (OC3, OC7).

## Ce face
1. **Acces la datele de utilizare:** butonul deschide setarea Android unde pornești accesul pentru OutThere.
2. **Conectare:** scrii codul de 6 caractere de pe site. Codul leagă telefonul de contul tău; pe telefon nu e nevoie de parolă.
3. **Trimitere:** la conectare trimite ultimele 7 zile (cât păstrează Android), apoi o dată pe oră, prin WorkManager, când e internet.

Pe server ajung doar `app_package` (primele 10 aplicații ale zilei + rânduri agregate pe categorie pentru restul), `app_category`, `day`, `hour`, `minutes`, prin funcțiile `pair_device`, `submit_screen_time_device` și `unpair_device` din `offline-club/supabase/migrations/20261212000006_device_tokens.sql` și `20261212000007_other_apps_by_category.sql`.

## Configurare (local, niciodată pe GitHub)
În `offline-club/android/local.properties`:

```
sdk.dir=C\:\\Users\\<tu>\\AppData\\Local\\Android\\Sdk
offlineclub.supabaseUrl=https://<proiect>.supabase.co
offlineclub.supabaseAnonKey=<cheia anon>
```

Cheia `anon` e publică prin design. Cheia `service_role` nu se pune niciodată aici.

## Build și instalare
```
cd offline-club/android
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Pe telefon: Setări → Despre telefon → apasă de 7 ori pe „Numărul versiunii”, apoi Opțiuni pentru dezvoltatori → Depanare USB.

## Structură
- `HourlyAggregator.kt`: evenimente de prim-plan → minute pe aplicație și oră (logică pură).
- `UsageReader.kt`: citește evenimentele din `UsageStatsManager` și categoria aplicației.
- `SupabaseApi.kt`: apelurile HTTP la `pair_device`, `submit_screen_time_device` și `unpair_device`, doar cu cheia anon.
- `Sync.kt`: o trimitere și job-ul orar (WorkManager).
- `MainActivity.kt`: singurul ecran, construit din cod (fără AppCompat).

## Aspect (OC48)
Brandul OutThere, la fel ca tema OC39 de pe site: fundal crem, verde-închis (`#1E3D30`), carduri colorate (mentă, unt, piersică), butoane-pastilă. Logo-ul e hamsterul care se uită peste cuvântul „OutThere”; iconița și hamsterii sunt copiați din `web/public/brand/` în `res/drawable-nodpi/`. Fontul e Inter (licență OFL în `res/raw/inter_license.txt`), inclus ca fișiere `.ttf` în `res/font/`, fără bibliotecă nouă. Identificatorul aplicației e `ro.outthere.collector` (`applicationId`); pachetul din cod (`namespace` și fișierele Kotlin) rămâne `ro.offlineclub.collector`. Fiind alt identificator, APK-ul se instalează ca aplicație nouă: dezinstalează vechiul „Offline Club” (înainte apasă „Deconectează” în aplicația veche, altfel pe cont rămâne un token de dispozitiv orfan; poate fi șters și de pe site) și leagă telefonul din nou cu un cod de pe site.
