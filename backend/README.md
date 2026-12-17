# StudyMemora Backend

## Vereisten

- **Node.js** v18 of hoger
- **MariaDB** v10.6 of hoger
- **Ollama** (optioneel, voor AI flashcard generatie)

---

## 🚀 Quick Start

```bash
cd backend
npm install
cp .env.example .env
npm run db:init
npm run db:seed
npm run dev
```

---

## 📋 Stap-voor-stap Installatie

### Stap 1: MariaDB Installeren

#### macOS
```bash
# 1. Installeer MariaDB via Homebrew
brew install mariadb

# 2. Start MariaDB
brew services start mariadb

# 3. Controleer of het draait
brew services list
```

#### Windows
1. Ga naar https://mariadb.org/download/
2. Download **MariaDB Server** (kies "MSI Package")
3. Voer de installer uit
4. **Belangrijk:** Onthoud het root wachtwoord dat je instelt!
5. Vink aan: "Use UTF8 as default server's character set"
6. MariaDB start automatisch als Windows service

---

### Stap 2: Database Gebruiker Aanmaken

#### macOS
Open Terminal en voer dit uit:
```bash
mariadb -u $(whoami) -e "CREATE USER IF NOT EXISTS 'studymemora'@'localhost' IDENTIFIED BY 'studymemora123'; GRANT ALL PRIVILEGES ON *.* TO 'studymemora'@'localhost'; FLUSH PRIVILEGES;"
```

#### Windows
1. Open **Command Prompt** (als Administrator)
2. Verbind met MariaDB:
```bash
mysql -u root -p
```
3. Voer je root wachtwoord in (dat je bij installatie hebt gekozen)
4. Voer deze SQL commando's uit:
```sql
CREATE USER IF NOT EXISTS 'studymemora'@'localhost' IDENTIFIED BY 'studymemora123';
GRANT ALL PRIVILEGES ON *.* TO 'studymemora'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

---

### Stap 3: Backend Instellen

```bash
# 1. Ga naar de backend folder
cd backend

# 2. Installeer dependencies
npm install

# 3. Maak .env bestand aan (kopie van example)
cp .env.example .env

# 4. Maak de database tabellen aan
npm run db:init

# 5. Laad dummy data (test gebruikers & flashcards)
npm run db:seed

# 6. Start de backend server
npm run dev
```

✅ De backend draait nu op `http://localhost:3000`

---

### Stap 4: DBeaver Installeren (Database GUI)

Wij gebruiken **DBeaver** om de database visueel te beheren.

#### macOS
```bash
brew install --cask dbeaver-community
```

#### Windows
1. Ga naar https://dbeaver.io/download/
2. Download **Windows (installer)**
3. Voer de installer uit

---

### Stap 5: Verbinden met de Database in DBeaver

1. Open **DBeaver**
2. Klik op het **stekker icoon** (linksboven) of ga naar `Database` → `New Database Connection`
3. Zoek en selecteer **MariaDB** → klik **Next**
4. Vul de volgende gegevens in:

| Veld | Waarde |
|------|--------|
| Host | `127.0.0.1` |
| Port | `3306` |
| Database | `studymemora` |
| Username | `studymemora` |
| Password | `studymemora123` |

5. Klik op **Test Connection**
   - Als DBeaver vraagt om drivers te downloaden → klik **Download**
   - Je zou een ✅ groen vinkje moeten zien
6. Klik op **Finish**

Nu zie je links in de navigator de database `studymemora` met alle tabellen!

---

## 📁 Environment Variables (.env)

Het `.env` bestand bevat de configuratie. Kopieer `.env.example` en pas aan indien nodig:

```env
# Server
PORT=3000
NODE_ENV=development

# Database (MariaDB)
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=studymemora
DB_PASS=studymemora123
DB_NAME=studymemora

# JWT (voor authenticatie)
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=1h
```

**Let op:** Gebruik `127.0.0.1` in plaats van `localhost` voor een stabiele TCP connectie.

---

## 📜 NPM Scripts

| Script | Beschrijving |
|--------|--------------|
| `npm run dev` | Start backend in development mode (auto-reload) |
| `npm start` | Start backend in production mode |
| `npm run db:init` | Maak database en tabellen aan |
| `npm run db:seed` | Laad dummy data (test users & flashcards) |
| `npm run db:reset` | Reset database (init + seed) |

---

## 🗄️ Database Tabellen

| Tabel | Beschrijving |
|-------|--------------|
| `users` | Gebruikers (studenten & admins) |
| `schools` | Scholen |
| `flashcard_sets` | Flashcard sets met metadata |
| `flashcards` | Individuele flashcards (vraag/antwoord) |
| `set_likes` | Likes op sets (many-to-many) |
| `reports` | Rapporteringen van content |
| `favorite_searches` | Opgeslagen zoekopdrachten |
| `contact_messages` | Contactformulier berichten |

---

## ❓ Veelvoorkomende Problemen

### "Access denied for user"
→ De database gebruiker bestaat niet of heeft verkeerde rechten.
→ Voer Stap 2 opnieuw uit.

### "Connection refused" of "Can't connect"
→ MariaDB draait niet. Start het:
- **Mac:** `brew services start mariadb`
- **Windows:** Open Services app → zoek "MariaDB" → Start

### "Unknown database 'studymemora'"
→ Voer `npm run db:init` uit om de database aan te maken.

### DBeaver vraagt om drivers
→ Klik gewoon op **Download** - DBeaver downloadt automatisch de juiste MariaDB drivers.

---

## 👤 Test Accounts

Na het runnen van `npm run db:seed` of `npm run db:reset` zijn deze accounts beschikbaar:

| Email | Rol | Wachtwoord |
|-------|-----|------------|
| admin@studymemora.be | Admin | password123 |
| jan@ehb.be | Student (EHB) | password123 |
| lisa@kuleuven.be | Student (KU Leuven) | password123 |
| mohammed@ugent.be | Student (UGent) | password123 |
| sophie@vub.be | Student (VUB) | password123 |
| thomas@uantwerpen.be | Student (UAntwerpen) | password123 |

---

## 🔄 Database Resetten

Als je de database volledig opnieuw wilt opzetten:
```bash
npm run db:reset   # Of apart:
npm run db:init    # Tabellen aanmaken
npm run db:seed    # Dummy data laden
```

---

## 🤖 AI Flashcard Generatie

De backend ondersteunt automatische flashcard generatie via **Ollama** (lokale AI).

📖 **Volledige documentatie:** [src/services/README.md](src/services/README.md)

---

## 🔌 API Endpoints

### Authenticatie (`/api/auth`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| POST | `/register` | Nieuw account aanmaken |
| POST | `/login` | Inloggen (retourneert JWT). Na vijf mislukte pogingen per IP volgt HTTP 429. |

### Flashcard Sets (`/api/flashcard-sets`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/schools` | Scholen ophalen |
| GET | `/my` | Eigen sets ophalen |
| GET | `/:id` | Set details + kaarten ophalen |
| POST | `/` | Nieuwe set aanmaken |
| PUT | `/:id` | Set bewerken |
| DELETE | `/:id` | Set verwijderen (soft delete) |
| PATCH | `/:id/visibility` | Zichtbaarheid wisselen (privé ↔ community) |

### Community (`/api/community`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/sets` | Publieke sets ophalen (met filters) |
| GET | `/sets/:id` | Specifieke set + kaarten ophalen |
| GET | `/schools` | Scholen ophalen |
| POST | `/searches` | Zoekopdracht opslaan |
| POST | `/sets/:id/like` | Set liken |
| DELETE | `/sets/:id/like` | Set unliken |
| POST | `/sets/:id/report` | Set rapporteren |

### AI (`/api/ai`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| POST | `/pdf-to-text` | PDF naar tekst converteren |
| POST | `/generate-flashcards` | Flashcards genereren uit tekst |

### Gebruikers (`/api/users`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/` | Alle gebruikers ophalen (admin) |
| GET | `/me` | Eigen profiel ophalen |
| PUT | `/me` | Profiel bewerken |
| DELETE | `/me` | Account verwijderen |
| PATCH | `/:id/status` | Gebruiker blokkeren/deblokkeren (admin) |
| GET | `/profile-options` | Scholen & opleidingen voor profiel |
| GET | `/dashboard/stats` | Dashboard statistieken |
| GET | `/dashboard/favorites` | Favoriete sets ophalen |

### Admin (`/api/admin`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/profile` | Admin profiel |
| GET | `/dashboard` | Admin dashboard stats |

### Rapportages (`/api/admin/reports`) - Admin only
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/` | Alle open reports ophalen |
| GET | `/:id` | Report details ophalen |
| GET | `/:id/flashcards` | Flashcards van gerapporteerde set |
| PATCH | `/:id/close` | Report sluiten (geen actie) |
| PATCH | `/:id/hide-set` | Set verbergen + report resolved |
| PATCH | `/:id/delete-set` | Set verwijderen + report resolved |
| POST | `/:id/warn` | Waarschuwing sturen naar gebruiker |

### Opgeslagen Zoekopdrachten (`/api/saved-searches`)
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| GET | `/` | Alle opgeslagen zoekopdrachten |
| POST | `/` | Nieuwe zoekopdracht opslaan |
| DELETE | `/:id` | Zoekopdracht verwijderen |

### Overige
| Method | Endpoint | Beschrijving |
|--------|----------|--------------|
| POST | `/api/change-password` | Wachtwoord wijzigen |
| POST | `/api/contact` | Contactformulier versturen |
| GET | `/api/reports` | Rapportage indienen (student) |

---

## 🚀 Productie Deployment

### Belangrijke stappen voor productie:

1. **Stel een sterke `JWT_SECRET` in:**
   ```env
   JWT_SECRET=een_lange_random_string_van_minstens_32_tekens
   ```
   De backend start niet als `JWT_SECRET` ontbreekt, leeg is of alleen uit spaties of andere witruimte bestaat.

2. **Database credentials aanpassen:**
   Gebruik sterke wachtwoorden, niet de development defaults.

3. **`NODE_ENV` instellen:**
   ```env
   NODE_ENV=production
   ```

4. **CORS configureren:**
   Pas `app.js` aan om alleen je frontend domein toe te staan.

### Veelgebruikte hosting platforms:
- **Railway** - Eenvoudig, gratis tier beschikbaar
- **Render** - Gratis tier (slaapt na 15 min inactiviteit)
- **DigitalOcean App Platform**
- **Heroku**

---

## 🔐 JWT Token Informatie

- Registratie en login gebruiken dezelfde geldigheidsduur. Zonder `JWT_EXPIRES_IN` is dat 3600 seconden (1 uur).
- Gebruik een positief geheel getal zonder voorloopnul met `s`, `m` of `h`, bijvoorbeeld `30s`, `15m` of `1h`. Ook `60m` en `3600s` zijn geldig.
- De backend stopt bij een expliciet lege waarde, een ongeldig formaat of een duur boven één uur. Een getal zonder eenheid, zoals `60`, wordt geweigerd.
- **Algoritme:** HS256

Vervang in een bestaande `backend/.env` alleen de regel `JWT_EXPIRES_IN=7d` door `JWT_EXPIRES_IN=1h` en herstart de backend. Laat `JWT_SECRET` ongewijzigd. Een procesvariabele heeft voorrang op het bestand.

De nieuwe duur geldt voor nieuw uitgegeven tokens. Eerder uitgegeven tokens behouden hun oorspronkelijke `exp`. Na expiratie moet de gebruiker opnieuw inloggen. De frontend verwijdert een verlopen token niet automatisch op het vervaltijdstip.

### AUTH-02 testen zonder MariaDB

Voer vanuit `backend` de regressietests uit met `node --test test/auth-01.test.js test/auth-02.test.js`. De tests gebruiken tijdelijke sleutels en simuleren de database. De klok wordt voor de expiratiecontrole verzet naar één seconde vóór en precies op `exp`.

Voor Postman start je in PowerShell een afzonderlijke testserver op loopback met de standaardduur:

```powershell
node --input-type=module -e "import { startAuthTestServer } from './test/fixtures/auth-02-server.js'; await startAuthTestServer(undefined, 3102)"
```

De testserver gebruikt de echte routers met één tijdelijke student en een private testset. De lokale `.env` wordt overgeslagen. Gebruik alleen fictieve gegevens. Stop met Ctrl+C en vervang `undefined` door `'60s'` voor de korte test. Bij elke start vervallen de testgegevens en verandert de testsleutel. Registreer de student daarom opnieuw.

1. Maak een lokaal Postman-environment actief. Gebruik als basis-URL `http://127.0.0.1:3102/api`.
2. Verstuur `POST /auth/register` met JSON-velden `firstName`, `lastName`, `username`, `email` en `password`. Verwacht 201. Verstuur daarna `POST /auth/login` met dezelfde `email` en `password`. Verwacht 200.
3. Gebruik bij beide requests onder **Scripts → Post-response** het onderstaande script. Stel `expected` voor de tweede testronde in op `60`.

```javascript
const expected = 3600;
const { token } = pm.response.json();
const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
const { exp, iat } = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')));
pm.test(`Geldigheidsduur: ${exp - iat} seconden`, () => pm.expect(exp - iat).to.equal(expected));
pm.environment.set('auth02_token', token);
```

4. Kies **Authorization → Bearer Token** met `{{auth02_token}}` bij de drie GET-requests hieronder. Stuur ze direct na login en opnieuw na 65 seconden in de korte testronde. Gebruik hetzelfde token en laat de server draaien. Het uitlezen van `exp - iat` controleert de duur. De GET-requests controleren of de backend de vervaltijd afdwingt.

| GET-pad | Geldig | Verlopen |
|---|---:|---:|
| `/flashcard-sets/my` | 200 | 401 |
| `/users/me` | 200 | 403 |
| `/flashcard-sets/1` (optionele authenticatie, private testset) | 200 | 403 |

Verwijder na afloop `auth02_token` uit het lokale environment. Houd wachtwoorden, volledige JWT's en autorisatieheaders buiten screenshots.

## AUTH-03 – Login rate limiting

De middleware in `src/middleware/loginRateLimit.js` gebruikt `express-rate-limit` vóór de handler van `POST /api/auth/login`. Een geweigerd verzoek bereikt de database en de wachtwoordcontrole niet. Registratie en andere routes houden hun bestaande gedrag.

- Per IP-adres begint bij het eerste loginverzoek een vast venster van 15 minuten (900 seconden). Na vijf mislukte pogingen wordt elke volgende login binnen dat venster geweigerd, ook met het juiste wachtwoord.
- De loginhandler telt onvolledige invoer (400), ongeldige gegevens (401) en geblokkeerde accounts (403) mee. Een succesvolle login (200) of serverfout (500) verbruikt geen poging. Een geslaagde login wist eerdere fouten niet.
- De middleware reserveert bij binnenkomst een poging en corrigeert de teller na de respons. Daardoor kan de `RateLimit`-header van een succesvolle login de tijdelijke reservering tonen. Ook gelijktijdige aanvragen tellen voorlopig mee.
- HTTP 429 bevat `{"error":"Te veel mislukte inlogpogingen. Probeer het later opnieuw."}` en `Retry-After` in seconden. Nieuwe 429-antwoorden verlengen het venster niet. Er verandert niets aan `users.is_blocked`.

Express gebruikt het verbindingsadres met `trust proxy` op `false`. Een client kan de teller niet kiezen via `X-Forwarded-For` of `Forwarded`. IPv4 en de overeenkomstige IPv4-mapped IPv6-notatie delen een teller. Andere IPv6-adressen worden afzonderlijk geteld. Configureer bij latere inzet achter een reverse proxy uitsluitend de bekende, vertrouwde proxies die de doorgestuurde headers zelf beheren.

De tellers staan in het geheugen van één Node.js-proces. Bij een herstart gaan ze verloren en meerdere instanties delen ze niet. Gebruik bij schaalvergroting een gedeelde opslag. Gebruikers achter hetzelfde publieke IP kunnen elkaar tijdelijk hinderen. Aanvragen vanaf verschillende IP-adressen vallen onder afzonderlijke limieten.

### Testen zonder bestaande databasegegevens te wijzigen

Voer vanuit `backend` in PowerShell de volledige suite uit. De AUTH-03-tests gebruiken de bestaande testserver met een gesimuleerde database en verzetten de klok in het testproces. De productielimiet blijft vijf pogingen per 900 seconden. Er is geen extra instelling in `.env` nodig.

```powershell
node --test --test-reporter=tap test/auth-01.test.js test/auth-02.test.js test/auth-03.test.js
```

Start voor Postman de geïsoleerde server in een apart proces. De bestaande fixture vermeldt AUTH-02 in de console en laadt ook de huidige loginmiddleware.

```powershell
node --input-type=module -e "import { startAuthTestServer } from './test/fixtures/auth-02-server.js'; await startAuthTestServer(undefined, 3103)"
```

Gebruik alleen deze testserver op `http://127.0.0.1:3103/api/auth`. Kies in Postman **No Auth** en **Body → raw → JSON**.

1. Verstuur `POST /register` met `{"firstName":"Test","lastName":"Student","username":"auth03","email":"student@example.test","password":"Demo-03!"}`. Verwacht 201.
2. Verstuur `POST /login` met `{"email":"student@example.test","password":"Demo-03!"}`. Verwacht 200. Houd de JWT buiten screenshots.
3. Vervang alleen het testwachtwoord door `onjuist`. Verstuur vijf keer binnen hetzelfde venster. Elke poging geeft 401, bij de vijfde staat `remaining=0` in `RateLimit`.
4. Verstuur nogmaals. Controleer 429, de foutmelding en **Headers → Retry-After**. Het juiste testwachtwoord geeft binnen hetzelfde venster ook 429.
5. Laat de server draaien en wacht het laatst gemelde aantal seconden plus één seconde. Herhaal de correcte login en controleer 200. Stop de testserver met Ctrl+C. Een herstart wist de tijdelijke student en de teller en vormt dus geen bewijs van automatisch herstel.
