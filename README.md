# PonudeApp — MVP

Aplikacija za upravljanje cenovnicima i kreiranje ponuda.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS + shadcn/ui komponente
- MySQL (`ponudaapp`) preko `mysql2` (bez Prisma)

## Pokretanje

1. Kreirajte bazu i tabele:

```bash
mysql -u root -p < scripts/init.sql
```

2. Podesite `.env.local` (kopirajte iz `.env.example`):

```
MYSQL_HOST=mysql-xxxxx.c.aivencloud.com
MYSQL_PORT=28711
MYSQL_USER=avnadmin
MYSQL_PASSWORD=vaša_aiven_lozinka
MYSQL_DATABASE=ponudaapp
MYSQL_SSL=true
```

**Važno:** koristite bazu `ponudaapp`, ne `defaultdb`. Na Aiven-u pokrenite `scripts/init.sql` ako tabele još ne postoje.

3. Instalacija i dev server:

```bash
npm install
npm run dev
```

Otvorite [http://localhost:3000](http://localhost:3000). `/` je marketing; aplikacija je `/app` (posle logina `/products`).

## Operacije (produkcija)

Kratak runbook pre plaćajućih klijenata.

### Deploy (Vercel)

1. Production branch → Vercel Project (ne Shared env za Budget ako delite MYSQL_*).
2. Posle izmene env: **Redeploy**.
3. Provera: `GET https://<domen>/api/health` — `ok: true`, `dbPing: ok`. Boolean polja bez tajni: Stripe, Resend, `healthAlertsConfigured`. `googleRedirectUri` mora biti stabilan domen iz `NEXT_PUBLIC_APP_URL`.

### Env (kompletna lista u `.env.example`)

Obavezno na Vercelu (Production): `MYSQL_*` (ili `PONUDEAPP_DATABASE` ako Shared `MYSQL_DATABASE=defaultdb`), `JWT_SECRET` (**jedan**, bez `AUTH_SECRET`), `AUTH_REQUIRED=true`, `NEXT_PUBLIC_APP_URL=https://<stabilan-domen>` (ne preview URL).

Po potrebi: Stripe, Resend, `SUPERADMIN_EMAILS`, `CRON_SECRET`, `HEALTH_ALERT_EMAIL`, `SLACK_WEBHOOK_URL`.

`.env.local` je u `.gitignore` — ne commituj ključeve.

### Google OAuth (stabilan domen)

1. `NEXT_PUBLIC_APP_URL` = produkcija (custom domen ili stabilan production host)
2. Google Console: redirect samo `https://<taj-domen>/api/auth/google/callback` (+ localhost za dev)
3. Kod koristi env URL za `redirect_uri` — preview hash URL se više ne šalje Google-u

### Health alarm (baza)

1. Vercel: `CRON_SECRET`, `HEALTH_ALERT_EMAIL` i/ili `SLACK_WEBHOOK_URL` (+ Resend za mail)
2. Cron u `vercel.json`: jednom dnevno u 08:00 UTC `/api/cron/health` (Hobby limit; Bearer `CRON_SECRET`; na Pro planu možeš `0 * * * *`)
3. Ručno: `curl -H "Authorization: Bearer $CRON_SECRET" https://<domen>/api/cron/health`
4. Alarm posle 2 uzastopna pada; cooldown 30 min; oporavak šalje „ponovo radi“

### Stripe webhook

Kod (Checkout, Portal, webhook) već postoji; aktivacija je poseban korak.

1. Stripe Dashboard → Developers → Webhooks → endpoint `https://<domen>/api/stripe/webhook`
2. Eventi: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
3. `STRIPE_WEBHOOK_SECRET` = signing secret (`whsec_...`)
4. Customer Portal: Settings → Billing → Customer portal (uključen)
5. Lokalno: `stripe listen --forward-to localhost:3000/api/stripe/webhook`

### Resend (email)

1. API ključ → `RESEND_API_KEY`, pošiljalac → `EMAIL_FROM`
2. DNS na domenu (Resend Dashboard → Domain): SPF, DKIM, opciono DMARC
3. Dok domen nije verifikovan, koristi `onboarding@resend.dev` samo za test na sopstveni inbox
4. Bez ključa u dev-u mail se loguje u konzolu (nije „poslato“)

### Super-admin (operator, nije klijent)

Pristup: `users.role = superadmin` **ili** email u `SUPERADMIN_EMAILS`.

```bash
node scripts/create-user.mjs you@example.com "<lozinka>" "Ops" superadmin
```

Ruta `/internal/admin` — lista org, plan, status, suspend. **Nije u sidebaru.** Impersonate je isključen.

Suspend org → niko iz te firme ne može login (postojeće sesije padaju). Super-admin i dalje može da uđe da ukine suspenziju.

### Backup (Aiven)

Aiven MySQL radi **automated backups** (service → Backups). Restore:

1. Aiven Console → servis → **Backups** → Restore (novi servis ili fork, ne overwrite produkcije naslepo)
2. Ažuriraj `MYSQL_HOST` / `MYSQL_PORT` / lozinku na novi endpoint
3. Proveri `MYSQL_DATABASE` / `PONUDEAPP_DATABASE=ponudaapp` (ne `defaultdb`)
4. `GET /api/health` dok `dbPing=ok`

Opciono lokalno (samo DDL, bez podataka):

```bash
npm run backup:schema
```

Fajl ide u `backups/` (gitignored).

## Stranice

| Ruta | Opis |
|------|------|
| `/` | Marketing (ulogovani → `/app`) |
| `/app` | Početna aplikacije |
| `/products` | Tabela proizvoda, pretraga, filter |
| `/upload` | Uvoz cenovnika (.pdf ili .xlsx) |
| `/quotes` | Lista ponuda |
| `/quotes/new` | Quote builder |
| `/quotes/[id]` | Detalji + PDF/Excel export |
| `/settings/billing` | Plan / Stripe |
| `/internal/admin` | Operator: org + suspend (nije u meniju) |

## Upload cenovnika

PDF ili Excel (.xlsx). PDF mora da ima tekst; skenirana slika se ne čita.

Excel — podržane kolone:

- `sku` (obavezno)
- `name` ili `naziv` (obavezno)
- `price` ili `cena` (obavezno)
- `category` ili `kategorija` (opciono)

Ako SKU postoji → ažurira se cena. Inače → novi proizvod.

## API

- `GET/POST /api/products`
- `GET/POST /api/quotes`
- `GET /api/quotes/:id`
- `POST /api/upload` (multipart form)
