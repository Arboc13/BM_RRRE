# Offline Club – autentificare și logare

Cu Supabase nu scriem autentificarea de la zero: **Supabase Auth face aproape tot**. Rămân de făcut trei lucruri.

## 1. Site-ul (Next.js): direct cu Supabase Auth

- **Înregistrare / logare:** `supabase.auth.signUp({ email, password })` și `signInWithPassword(...)`.
- **Sesiunea:** pachetul `@supabase/ssr`, care ține sesiunea în cookie-uri, ca să meargă și în Server Components, și în middleware.
- **Confirmarea emailului:** se activează din dashboard, la *Authentication → Sign In / Providers → Email → Confirm email*.
- **Resetarea parolei:**
  1. Pe pagina „Am uitat parola”:
     ```ts
     await supabase.auth.resetPasswordForEmail(email, {
       redirectTo: `${location.origin}/auth/callback?next=/reset-parola`,
     });
     ```
  2. Ruta `/auth/callback` schimbă codul primit pe o sesiune, cu `exchangeCodeForSession(code)`, apoi face redirect la `next`.
  3. Pe pagina `/reset-parola`: `supabase.auth.updateUser({ password: parolaNoua })`.
- În dashboard, la *Authentication → URL Configuration*:
  - **Site URL** = domeniul de pe Vercel;
  - la **Redirect URLs** adăugăm `http://localhost:3000/**` și `https://*-<echipa>.vercel.app/**`, ca să meargă și deploy-urile de preview.

## 2. Emailurile: obligatoriu SMTP propriu

Fără SMTP propriu, serverul de email implicit al Supabase trimite doar la adresele membrilor echipei proiectului și are o limită foarte mică (2 emailuri pe oră). Pentru utilizatori reali avem nevoie de SMTP propriu.

Soluția e să conectăm **Brevo** (planul gratuit: 300 de emailuri pe zi) la *Authentication → Emails → SMTP Settings*:

- host `smtp-relay.brevo.com`, port `587`;
- userul și cheia SMTP le luăm din contul Brevo.

Cu SMTP propriu, limita crește la 30 de emailuri pe oră implicit, iar valoarea se poate mări din *Rate Limits*. Tot cu SMTP propriu putem traduce în română șabloanele de email.

## 3. Aplicația Android: legarea prin cod de 6 cifre, cu Edge Functions

Aplicația nu se loghează cu parolă. Primește un **token de dispozitiv**, iar toată logica sensibilă rulează în **Supabase Edge Functions**. Doar acolo stă `service_role key`, adăugată ca secret în Supabase. Cheia asta nu ajunge niciodată în Next.js sau în APK.

### Tabele (toate cu RLS activat)

```
pairing_codes(user_id, code_hash, expires_at, used)
device_tokens(id, user_id, token_hash, device_name, last_seen)
usage_hourly(user_id, hour, app, category, minutes)
```

### Fluxul

1. **Pe site** (utilizator logat): o funcție Postgres `create_pairing_code()` generează codul pentru `auth.uid()`. Codul expiră în 10 minute.
2. **În aplicație:** utilizatorul introduce codul, iar aplicația apelează Edge Function **`pair-device`**. Funcția:
   - verifică codul și îl marchează ca folosit;
   - generează un token aleator și salvează doar hash-ul lui;
   - returnează tokenul.

   Aplicația îl păstrează în EncryptedSharedPreferences.
3. **Upload-ul orar:** WorkManager apelează Edge Function **`ingest-usage`** cu header-ul `Authorization: Bearer <token>`. Funcția calculează hash-ul tokenului, găsește `user_id` și inserează rândurile.

```mermaid
sequenceDiagram
    participant S as Site (logat)
    participant DB as Supabase Postgres
    participant A as Aplicația Android
    participant F as Edge Functions
    S->>DB: create_pairing_code()
    DB-->>S: cod de 6 cifre (10 min)
    A->>F: pair-device(cod)
    F->>DB: verifică codul, salvează hash token
    F-->>A: token de dispozitiv
    loop în fiecare oră
        A->>F: ingest-usage (Bearer token)
        F->>DB: inserează în usage_hourly
    end
```

### Regulile RLS

- `usage_hourly`: utilizatorul poate doar **citi** rândurile lui (`user_id = auth.uid()`) și nu poate insera direct.
- `device_tokens`: utilizatorul poate citi și șterge rândurile lui. Așa butonul „Deconectează telefonul” de pe site e un simplu `delete`.

Ca să nu se poată ghici codul prin încercări repetate, `pair-device` refuză după 5 încercări greșite pentru același cod.

## `.env.example`

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=        # cheia publică (anon/publishable), e ok în browser
```

`SUPABASE_SERVICE_ROLE_KEY` **nu** se pune în acest fișier. Ea stă doar în secretele Edge Functions din Supabase, unde `SUPABASE_URL` și `SUPABASE_SERVICE_ROLE_KEY` sunt disponibile automat.

## Pe scurt

Supabase Auth pentru site, Brevo ca SMTP și două Edge Functions (`pair-device`, `ingest-usage`) pentru telefon.
