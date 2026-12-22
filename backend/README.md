# StudyMemora Backend

## Vereisten

- **Node.js** 24 aanbevolen voor de integratie (Helmet 9 vereist minimaal Node.js 22)
- **MariaDB** v10.6 of hoger
- **Ollama** (optioneel, voor AI flashcard generatie)

---

## Bestaande installatie starten

Behoud de bestaande `backend/.env`, `.env.mariadb` en het databasevolume. Start de bestaande MariaDB-service of container. Voer vervolgens vanuit de hoofdmap uit in PowerShell.

```powershell
Set-Location backend
npm.cmd start
```

## Nieuwe lokale installatie

### Stap 1 – Kies een MariaDB-installatie

Gebruik één lokale MariaDB-service of de Docker-instructies bij stap 2. Sla de installatie van een lokale service over als je Docker gebruikt.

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

### Stap 2 – Omgevingsbestanden voor een nieuwe installatie

Voer dit in PowerShell uit vanuit de **hoofdmap**. De controles voorkomen het overschrijven van bestaande bestanden. Het MariaDB-bestand is alleen nodig voor Docker.

```powershell
if (!(Test-Path -LiteralPath 'backend/.env')) { Copy-Item -LiteralPath 'backend/.env.example' -Destination 'backend/.env' }
if (!(Test-Path -LiteralPath '.env.mariadb')) { Copy-Item -LiteralPath '.env.mariadb.example' -Destination '.env.mariadb' }
```

Vul de kopieën lokaal in met een wachtwoordbeheerder. Bewaar ze als UTF-8. Zet in de Docker-configuratie geen aanhalingstekens rond de waarden. Willekeurige hexwaarden vermijden verschillen in de verwerking van speciale tekens tussen Docker en dotenv.

| Docker in de hoofdmap | Backend in `backend/.env` |
|---|---|
| `MARIADB_DATABASE` | `DB_NAME` met dezelfde naam. De meegeleverde SQL gebruikt `studymemora`. |
| `MARIADB_USER` | `DB_USER` met dezelfde niet-administratieve gebruiker |
| `MARIADB_PASSWORD` | `DB_PASS` met hetzelfde unieke applicatiewachtwoord |
| `MARIADB_ROOT_PASSWORD` | Alleen in Docker. Gebruik een onafhankelijk beheerderswachtwoord. |
| Geen | Genereer apart `JWT_SECRET` volgens SEC-02 hieronder. |

**Docker als alternatief voor een lokale MariaDB-service** — Start alleen voor een nieuwe installatie met een nieuw volume en een vrije poort 3306 vanuit de hoofdmap. Gebruik dit niet als er al een database draait.

```powershell
docker run --name studymemora-local --env-file .env.mariadb --publish 127.0.0.1:3306:3306 --volume studymemora-local-data:/var/lib/mysql --detach mariadb:11.4
```

Wacht tot de database gereed is. De [officiële MariaDB-image](https://mariadb.com/docs/server/server-management/automated-mariadb-deployment-and-administration/docker-and-mariadb/mariadb-server-docker-official-image-environment-variables) gebruikt deze instellingen bij de eerste initialisatie. Een wijziging van het bestand wijzigt geen wachtwoord in een bestaande database. Behoud bestaande volumes.

**Lokale MariaDB-service** — Laat de beheerder een apart applicatieaccount aanmaken voor de lokale verbinding, met rechten beperkt tot de applicatiedatabase. Gebruik voor schema-installatie alleen de benodigde aanvullende rechten. Vul de backendconfiguratie in met de overeengekomen waarden.

### Stap 3 – Backend instellen

Voer vanuit de hoofdmap `Set-Location backend` uit en installeer vanuit de backendmap de dependencies met `npm.cmd ci`. Gebruik `npm.cmd run db:init` alleen voor een nieuwe lege installatie. De opdracht maakt tabellen aan. Start vervolgens met `npm.cmd start`. De standaard-URL is `http://localhost:3000`.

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
4. Gebruik de host, poort, databasenaam en applicatiegebruiker uit de backendconfiguratie. Voer het wachtwoord alleen in het beveiligde wachtwoordveld van DBeaver in.

5. Klik op **Test Connection**
   - Als DBeaver vraagt om drivers te downloaden → klik **Download**
   - Je zou een ✅ groen vinkje moeten zien
6. Klik op **Finish**

Nu zie je links in de navigator de database `studymemora` met alle tabellen!

---

## SEC-02 – Veilige configuratie

De module `src/config/env.js` laadt uitsluitend `backend/.env` via een pad ten opzichte van de module. Bestaande procesvariabelen hebben voorrang, ook als ze leeg zijn. De backend leest het Docker-bestand niet. De databasepool en de losse databaseverbindingen gebruiken `src/config/database.js`.

| Variabele | Betekenis en validatie |
|---|---|
| `DB_USER` | Verplichte applicatiegebruiker. Geen rootaccount of witruimte aan de randen. |
| `DB_PASS` | Verplicht geheim. Geen leeg wachtwoord, uitsluitend witruimte, regeleinde of NUL-teken. Geldige spaties blijven behouden. |
| `DB_NAME` | Verplicht. 1–64 letters uit het Latijnse basisalfabet, cijfers, underscores of koppeltekens. De bestaande SQL-bestanden kiezen `studymemora`. De beheerscripts weigeren daarom een ander doel vóór het verbinden. |
| `DB_HOST` | Geldig IP-adres of hostnaam. Standaard `127.0.0.1`. |
| `DB_PORT` en `PORT` | Decimale gehele getallen 1–65535 zonder voorloopnul. Standaard 3306 voor MariaDB en 3000 voor lokale HTTP of 443 voor productie-HTTPS. De lokale Vite-proxy gebruikt poort 3000. |
| `JWT_SECRET` | Verplicht voor de backend. Minimaal 32 UTF-8-bytes. Gebruik een willekeurige waarde uit een veilige generator, bijvoorbeeld 32 willekeurige bytes als 64 hextekens. Lengte alleen bewijst geen willekeur. De databasescripts hebben geen JWT-sleutel nodig. |
| `JWT_EXPIRES_IN` | Standaard één uur. Een kortere duur is mogelijk volgens AUTH-02. |
| `NODE_ENV` | Optionele omgevingsnaam voor Node en Express. Gebruik lokaal bijvoorbeeld `development`. |

Laat optionele instellingen weg om hun standaard te gebruiken. De backend weigert expliciet lege poorten, een lege host en een lege JWT-duur. Configuratiefouten noemen de variabele zonder de ingevoerde waarde. Deze lokale validatie controleert geen databasebereikbaarheid of inlogrechten.

`MARIADB_ROOT_PASSWORD` is uitsluitend voor beheer. Gebruik voor `MARIADB_PASSWORD` een ander wachtwoord. Beide wachtwoorden en `JWT_SECRET` zijn geheim. Host, poorten, database- en accountnaam zijn verbindingsinstellingen. De lokale Ollama-URL en de frontend-API-URL zijn geen geheime sleutels. Plaats geen backendgeheimen in `frontend/`, gedeelde modules of [VITE-variabelen](https://vite.dev/guide/env-and-mode).

Git negeert de echte omgevingsbestanden. Alleen `backend/.env.example` en `.env.mariadb.example` zijn expliciet toegelaten. Vul deze voorbeelden nooit in. Geef uitsluitend het eigen account leesrechten op de lokale configuratie en houd haar buiten logs en screenshots.

### SEC-02 controleren vanuit de hoofdmap

De eerste opdracht vergelijkt de vorige Git-versie met geïsoleerde opstartproeven en controleert de ignore-regels. Ze toont geen echte instellingen. De tweede opdracht voert alle suites uit.

```powershell
node backend/scripts/sec-02-check.js
node --test --test-reporter=tap backend/test/auth-01.test.js backend/test/auth-02.test.js backend/test/auth-03.test.js backend/test/auth-04.test.js backend/test/auth-05.test.js backend/test/auth-06.test.js backend/test/sec-02.test.js
```

Neem voor het verslag de uitvoer van de eerste opdracht, de validatie in `backend/src/config/database.js` en het testtotaal op.

---

## 📜 NPM Scripts

| Script | Beschrijving |
|--------|--------------|
| `npm run dev` | Start backend in development mode (auto-reload) |
| `npm start` | Start de backend met de ingestelde omgeving |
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
Controleer het applicatieaccount en de lokaal ingestelde verbindingsgegevens. De backend gebruikt geen rootaccount.

### "Connection refused" of "Can't connect"
→ MariaDB draait niet. Start het:
- **Mac:** `brew services start mariadb`
- **Windows:** Open Services app → zoek "MariaDB" → Start

### "Unknown database 'studymemora'"
Controleer `DB_NAME` en de geselecteerde database. Initialiseer alleen een nieuwe, lege installatie volgens stap 3.

### DBeaver vraagt om drivers
→ Klik gewoon op **Download** - DBeaver downloadt automatisch de juiste MariaDB drivers.

---

## Testgegevens en reset

Seed en reset vereisen expliciet `NODE_ENV=development` of `NODE_ENV=test` én een lokale database op loopback. Stel dit alleen in voor een gecontroleerde wegwerpomgeving. Controleer het databasevolume vooraf. Een lokale tunnel kan naar een andere omgeving wijzen. Gebruik aparte accounts en laat het productieaccount geen schema's aanmaken of verwijderen.

Gebruik de fictieve accounts uit `src/database/seeds/` alleen in een wegwerpomgeving. De voorbeeldaccounts en hashes zijn openbaar in de repository. Hergebruik ze nergens anders.

**Let op** — `npm run db:reset` verwijdert de database en vult haar opnieuw. Dit is geen installatiestap. De AUTH- en SEC-regressietests vereisen geen reset, migratie of seeddata.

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

Beide POST-routes vereisen een geldige Bearer-sessie vóór de eigen limiter en verwerking. De PDF- en tekstlimieten blijven gelden. Voorbereide vraag-antwoordparen worden lokaal verwerkt. Voor Ollama geldt een deadline van 30 seconden, inclusief het lezen van het antwoord. Een time-out geeft HTTP 504.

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
| PUT | `/api/change-password` | Eigen wachtwoord wijzigen met een geldig Bearer-token |
| POST | `/api/contact` | Contactformulier versturen |
| GET | `/api/reports` | Rapportage indienen (student) |

---

## 🚀 Productie Deployment

1. Lever per omgeving een onafhankelijke JWT-sleutel aan via een secretbeheerder. Gebruik minimaal 32 cryptografisch willekeurige bytes voor HS256.
2. Geef de backend een eigen databaseaccount met rechten voor de benodigde bewerkingen. Houd beheer- en migratierechten apart.
3. Stel `NODE_ENV` in op `production` en beperk CORS tot het eigen frontenddomein. Neem lokale omgevingsbestanden nooit op in een image of frontendbuild.

### Productiestart en eerste beheerder

- Gebruik een aparte, lege productiedatabase en een eigen migratieaccount. Kopieer geen ontwikkeldata. Behoud het seedbestand als alleen-lezen referentie voor de startcontrole en voer het nooit uit in productie. Bij een bekende demo-identiteit of seedhash, een onleesbare referentie of een databasefout stopt de backend. Controleer bij wijzigingen ook het verwachte aantal seedaccounts in `productionAccounts.js`.
- Laat de aangewezen beheerder zich via HTTPS met een uniek wachtwoord registreren. Verifieer de identiteit en het exacte account-ID buiten de applicatie. Laat een bevoegde DBA in een gecontroleerde transactie uitsluitend dat account tot admin promoveren en `session_version` verhogen. Controleer dat precies één rij wijzigt, leg de goedkeuring vast en laat de beheerder opnieuw inloggen. Er is geen openbare route om zichzelf beheerder te maken.
- Bouw vanuit de hoofdmap met `npm.cmd --prefix frontend run build`. Start daarna `node backend/app.js` met `NODE_ENV=production`. De server levert `frontend/dist` en `/api` op dezelfde HTTPS-origin. Gebruik een geldig certificaat voor de host. Stel `TLS_CERT_FILE` en `TLS_KEY_FILE` in op absolute paden buiten het project met beperkte leesrechten. Stel `PUBLIC_ORIGIN` in op de exacte HTTPS-origin zonder afsluitende slash, inclusief een eventuele afwijkende poort uit `PORT`.
- `TLS_BIND_ADDRESS` is standaard `127.0.0.1`. Alleen een expliciet gekozen IP-adres kan dat veranderen. `HTTP_PORT` is standaard 80. De afzonderlijke HTTP-listener verwijst gewone GET/HEAD-navigatie met 308 door zonder querystring en weigert API-verzoeken, POST en authenticatieheaders. Gebruik direct HTTPS voor alle clients. HSTS geldt een jaar inclusief subdomeinen. Controleer die vooraf. TLS eindigt bij Node, proxyheaders worden niet vertrouwd. De lokale HTTP-servers voor ontwikkeling en preview zijn geen productieomgeving.

### Bestaande database na JOINT-04B

Maak vooraf een privéback-up en verifieer het herstel op een kopie. Voer vanuit de hoofdmap achtereenvolgens `node backend/src/database/init.js --visibility-only` en `node backend/src/database/init.js --audit-only` uit. Stop bij fouten. Controleer dat bestaande zichtbaarheid behouden blijft en dat `admin_audit` en alle betrokken tabellen InnoDB gebruiken. Start de bijgewerkte backend daarna opnieuw.

Migratie 003 maakt sets zonder expliciete keuze privé. Migratie 004 voegt het beheerauditlog toe. Geef de runtime via tabelrechten uitsluitend INSERT op `admin_audit`. Vermijd overkoepelende schrijfrechten. Geef alleen bevoegde auditors leesrechten en leg bewaartermijn, onafhankelijke archivering en controle vast. Het log bevat geslaagde acties met beheerders-ID, type, object-ID, tijd en resultaat. Bij `report.warn` is `related_id` de ontvanger, bij `report.delete_set` de set. De bestaande beveiligingsmonitoring blijft foutresponses verwerken.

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

De ingestelde duur geldt voor nieuw uitgegeven tokens. Sinds AUTH-04 weigert de backend ook eerder uitgegeven tokens met een oorspronkelijke duur boven één uur. Na expiratie moet de gebruiker opnieuw inloggen. De frontend verwijdert een verlopen token niet automatisch op het vervaltijdstip.

### AUTH-02 testen zonder MariaDB

Voer vanuit `backend` de regressietests uit met `node --test test/auth-01.test.js test/auth-02.test.js`. De tests gebruiken tijdelijke sleutels en simuleren de database. De klok wordt voor de expiratiecontrole verzet naar één seconde vóór en precies op `exp`.

Voor Postman start je in PowerShell een afzonderlijke testserver op loopback met de standaardduur:

```powershell
node --input-type=module -e "import { startAuthTestServer } from './test/fixtures/auth-02-server.js'; await startAuthTestServer(undefined, 3102)"
```

De testserver gebruikt de echte routers met één tijdelijke student en een private testset. De lokale `.env` wordt overgeslagen. Gebruik alleen fictieve gegevens. Stop met Ctrl+C en vervang `undefined` door `'60s'` voor de korte test. Bij elke start vervallen de testgegevens en verandert de testsleutel. Registreer de student daarom opnieuw.

1. Maak een lokaal Postman-environment actief. Gebruik als basis-URL `http://127.0.0.1:3102/api`.
2. Verstuur `POST /auth/register` met JSON-velden `firstName`, `lastName`, `username`, `email` en `password`. Kies een fictieve waarde van 15 tot 72 ASCII-letters. Verwacht 201. Verstuur daarna `POST /auth/login` met dezelfde `email` en `password`. Verwacht 200.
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
| `/users/me` | 200 | 401 |
| `/flashcard-sets/1` (optionele authenticatie, private testset) | 200 | 401 |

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

1. Verstuur `POST /register` met `{"firstName":"Test","lastName":"Student","username":"auth03","email":"student@example.test","password":"fictieve testzin voor auth03"}`. Verwacht 201.
2. Verstuur `POST /login` met `{"email":"student@example.test","password":"fictieve testzin voor auth03"}`. Verwacht 200. Houd de JWT buiten screenshots.
3. Vervang alleen het testwachtwoord door `onjuist`. Verstuur vijf keer binnen hetzelfde venster. Elke poging geeft 401, bij de vijfde staat `remaining=0` in `RateLimit`.
4. Verstuur nogmaals. Controleer 429, de foutmelding en **Headers → Retry-After**. Het juiste testwachtwoord geeft binnen hetzelfde venster ook 429.
5. Laat de server draaien en wacht het laatst gemelde aantal seconden plus één seconde. Herhaal de correcte login en controleer 200. Stop de testserver met Ctrl+C. Een herstart wist de tijdelijke student en de teller en vormt dus geen bewijs van automatisch herstel.

## AUTH-04 – Centrale JWT-middleware

Alle beschermde routers gebruiken `src/middleware/auth.js`. De exports in `src/routes/auth.js` blijven beschikbaar voor bestaande imports. De middleware controleert één Bearer-token met HS256, de geconfigureerde sleutel en de maximale duur uit `src/config/jwt.js`. De claims `iat` en `exp` zijn verplicht. Uitgifte in de toekomst, een ongeldige volgorde of een duur boven 3600 seconden leidt tot weigering.

De identiteit in `req.user` bevat alleen `id`, `email` en `role`. De ID moet een positief geheel getal zijn. Zowel `userId` als de oudere claim `id` zijn ondersteund. Als beide voorkomen, moeten ze overeenkomen. Het e-mailadres wordt getrimd en op basisformaat gecontroleerd. De enige ondersteunde rollen zijn `student` en `admin`. Sinds JOINT-04A is ook een positieve gehele `sessionVersion` verplicht. De middleware leest de actuele rol, het e-mailadres, de blokstatus en de sessieversie uit MariaDB. Een geblokkeerd of verdwenen account en een afwijkende versie geven op beschermde routes 401. Onvoldoende rechten geven 403. Publieke routes met optionele authenticatie behandelen een ingetrokken token als anoniem.

### JOINT-04A – Bestaande MariaDB-installatie bijwerken

Stop de backend, maak een gecontroleerde back-up van de juiste database en controleer de configuratie voor `studymemora`. Voer vanuit de projecthoofdmap met migratierechten alleen de volgende opdracht uit.

```powershell
node .\backend\src\database\init.js --sessions-only
```

Controleer exitcode 0 en de kolom met `SHOW COLUMNS FROM studymemora.users LIKE 'session_version';`. Verwacht een unsigned integer met NOT NULL en standaardwaarde 1. Start daarna de bijgewerkte backend. Gebruik voor deze upgrade geen reset, seed of volledige initialisatie. De afzonderlijke migratie 002 bewaart gebruikers en bestaande versies bij herhaling. Een nieuwe installatie voert 001 tot en met 004 in volgorde uit.

Oude tokens zonder versie vervallen. Log opnieuw in. Een wachtwoordwijziging en elke wijziging van de blokstatus verhogen de versie in dezelfde SQL-update. Deblokkeren herstelt oude sessies dus niet. Accountverwijdering vergrendelt de eigen gebruikersrij en gebruikt één verbinding voor de volledige transactie.

### Gedrag per middleware

| Middleware | Zonder token | Ongeldig of verlopen | Geldig |
|---|---|---|---|
| `auth` | 401 | 401 | Gebruiker beschikbaar |
| `authenticateJWT` | 401 | 401 | Gebruiker beschikbaar |
| `optionalAuth` | Anoniem | Anoniem | Gebruiker beschikbaar |
| `requireAdmin` / `adminOnly` | Na verplichte authenticatie | Na verplichte authenticatie | Alleen admin, anders 403 |

### PowerShell

**Vanuit de hoofdmap** toont dit de verificatieplaatsen vóór AUTH-04 en in de werkmap. De zoekopdracht beperkt zich tot de applicatiecode. De tests controleren ook zelf JWT's.

```powershell
git grep -n -F 'jwt.verify(' 18e2398 -- backend/src
Get-ChildItem backend/src -Recurse -Filter *.js | Select-String -SimpleMatch 'jwt.verify('
```

**Vanuit de backendmap** voer je alle regressietests uit met TAP-uitvoer.

```powershell
node --test --test-reporter=tap test/auth-01.test.js test/auth-02.test.js test/auth-03.test.js test/auth-04.test.js
```

### Postman met een geïsoleerde server

Start **vanuit de backendmap** een nieuw testproces. Kies een tijdelijke ASCII-testwaarde die je nergens anders gebruikt. De invoer blijft verborgen. De server gebruikt de echte `app.js` en routers met gesimuleerde accounts, een tijdelijke JWT-sleutel, een geldigheidsduur van vijf seconden en zonder MariaDB of lokale `.env`.

```powershell
$test = Read-Host 'Kies een tijdelijke ASCII-testwaarde voor AUTH-04' -AsSecureString
[Net.NetworkCredential]::new('', $test).Password | node --input-type=module -e "import { readFileSync } from 'node:fs'; import { startAuth04Server } from './test/fixtures/auth-04-server.js'; await startAuth04Server({ password: readFileSync(0, 'utf8').trim(), port: 3104, duration: '5s' });"
```

1. Importeer `backend/test/auth-04.postman_collection.json` in Postman Desktop. Gebruik de lokale server op `http://127.0.0.1:3104`. Laat de requestnamen intact, want het script leest de testmodus en verwachte status uit de naam.
2. Voeg in de lokale Vault de waarde van de testserver toe als `auth04-demo`. Sta scripts tijdelijk toe via **Vault → Settings → Allow Vault secrets in scripts**. Geef alleen de geïmporteerde collectie toegang. Gebruik geen echte accountgegevens.
3. Kies een request en klik op **Send**, of gebruik **Run collection** met één iteratie. De collectie gebruikt **No Auth** en voegt de header zelf toe. Bij Student en Admin logt ze via `POST /api/auth/login` in als `student@example.test` of `admin@example.test` (200 met token en gebruiker). Ze schrijft de JWT niet naar een environment of console. Bij Verlopen controleert ze eerst HTTP 200, wacht zes seconden en gebruikt dezelfde JWT opnieuw. Bij Ongeldig stuurt ze `Bearer ongeldig`. Bij Zonder ontbreekt de header.
4. Controleer per request de HTTP-status, de JSON-body en **Test Results**. De tests gebruiken uitsluitend GET na de eventuele login. Neem geen screenshots van de Vault, headers, loginresponse of Postman Console.

| GET-pad | Testmodus | Verwachte status en JSON |
|---|---|---|
| `/health` | Zonder | 200 `{"status":"OK"}` |
| `/api/flashcard-sets/my` | Student | 200 `[]` |
| `/api/flashcard-sets/my` | Zonder | 401 `{"error":"Geen toegang. Log eerst in."}` |
| `/api/flashcard-sets/my` | Ongeldig, Verlopen | 401 `{"error":"Ongeldige of verlopen token."}` |
| `/api/users/me` | Zonder | 401 `{"error":"No token"}` |
| `/api/users/me` | Ongeldig, Verlopen | 401 `{"error":"Invalid token"}` |
| `/api/admin/dashboard` | Student | 403 `{"error":"Admins only"}` |
| `/api/admin/dashboard` | Admin | 200 `{"users":{"total":2,"admins":1}}` |
| `/api/flashcard-sets/2` | Zonder, Ongeldig | 200 `{"set":{"id":2,"ownerId":1,"title":"Publiek","visibility":"community"},"cards":[]}` |
| `/api/flashcard-sets/1` | Zonder | 401 `{"message":"Geen toegang."}` |
| `/api/flashcard-sets/1` | Admin | 403 `{"message":"Geen toegang."}` |
| `/api/flashcard-sets/1` | Student | 200 `{"set":{"id":1,"ownerId":1,"title":"Privé","visibility":"private"},"cards":[]}` |
| `/api/community/sets` | Zonder, Ongeldig | 200 `[{"id":2,"is_liked":0}]` |
| `/api/community/sets` | Student | 200 `[{"id":2,"is_liked":1}]` |

Stop de server met Ctrl+C. Voer in dezelfde PowerShell-terminal in de backendmap `$test.Dispose(); Remove-Variable test` uit. Verwijder `auth04-demo` uit de lokale Vault en herstel de vorige scriptinstelling. De tijdelijke accounts en sleutel verdwijnen met het testproces.

## AUTH-05 – Wachtwoordvereisten

Bij registratie en wijziging van het eigen wachtwoord controleert de backend het nieuwe wachtwoord vóór een databasequery of bcrypt-hash. Beide formulieren gebruiken dezelfde functie uit `shared/passwordPolicy.mjs` in de hoofdmap. Neem die map mee bij het uitrollen van de backend en het bouwen van de frontend.

- Minstens 15 Unicode-codepunten en maximaal 72 UTF-8-bytes. [bcrypt verwerkt alleen de eerste 72 bytes](https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns). De server weigert langere invoer met HTTP 400.
- Spaties aan de randen blijven behouden. Een lege waarde, alleen witruimte, ongeldige Unicode en andere datatypes dan tekst worden geweigerd. Er zijn geen verplichte tekencombinaties.
- Login en controle van het huidige wachtwoord blijven bestaande hashes accepteren. Een oude hash kan eerder afgekapt materiaal niet herstellen. Een wachtwoordwijziging past de nieuwe regels toe.

### Regressietests en Postman

Open Windows PowerShell **in de backendmap**. Voer alle vijf suites uit.

```powershell
node --test --test-reporter=tap test/auth-01.test.js test/auth-02.test.js test/auth-03.test.js test/auth-04.test.js test/auth-05.test.js
```

Start daarna **in de backendmap** de geïsoleerde server. Gebruik alleen de fictieve gegevens van de collectie.

```powershell
node --input-type=module -e "import { startAuth05Server } from './test/fixtures/auth-05-server.js'; const { base } = await startAuth05Server('x'.repeat(12), 3105); console.log('AUTH-05 met gesimuleerde database op ' + base)"
```

De server luistert alleen op `http://127.0.0.1:3105`. De test vervangt de pool door een simulatie vóór het laden van de routes. Het proces gebruikt een tijdelijke JWT-sleutel en leest geen lokale `.env`.

1. Kies in Postman Desktop **Import** en selecteer vanuit de hoofdmap `backend/test/auth-05.postman_collection.json`.
2. Open **StudyMemora AUTH-05** en kies **Run → Run manually**. Kies geen environment. Selecteer alle acht requests in de oorspronkelijke volgorde, één iteratie. Laat het bewaren van responses uitgeschakeld.
3. Start de run. De collectie gebruikt JSON en genereert fictieve waarden in het pre-requestscript. Request 02 zet het JWT in een lokale runvariabele. Requests 04 en 05 sturen dit automatisch mee als Bearer-token. Voer deze requests samen uit.
4. Controleer per request de status en de testnaam in **Test Results**. Houd de body van succesvolle registraties en logins, de autorisatieheaders, de console en alle wachtwoordwaarden buiten beeld.

| Nr. | Methode en pad | Test | Verwachte status en JSON-velden |
|---|---|---|---|
| 01 | POST `/api/auth/register` | 14 letters | 400 · `error` = `Het wachtwoord moet minstens 15 tekens bevatten.` |
| 02 | POST `/api/auth/register` | 15 letters | 201 · `message` = `Account succesvol aangemaakt!`, `token`, `user` |
| 03 | POST `/api/auth/register` | 37 keer é, 74 bytes | 400 · `error` = `Het wachtwoord mag maximaal 72 UTF-8-bytes bevatten.` |
| 04 | PUT `/api/change-password` | 14 letters, gelijke bevestiging | 400 · `message` = `Het wachtwoord moet minstens 15 tekens bevatten.` |
| 05 | PUT `/api/change-password` | Geldige wachtwoordzin en gelijke bevestiging | 200 · `message` = `Wachtwoord succesvol gewijzigd` |
| 06 | POST `/api/auth/login` | Vervangen wachtwoord | 401 · `error` = `Ongeldige inloggegevens.` |
| 07 | POST `/api/auth/login` | Nieuwe wachtwoordzin | 200 · `token`, `user.email` = `new@example.test` |
| 08 | POST `/api/auth/login` | Bestaand fictief account met 12 tekens | 200 · `token`, `user.email` = `legacy@example.test` |

Stop de testserver met **Ctrl+C**. Start het proces opnieuw voor elke volgende run. Dat verwijdert de tijdelijke accounts en tellers en voorkomt een registratieconflict (409). Er is geen databaseopruiming nodig.

## AUTH-06 – HTTP-statuscodes voor authenticatie en autorisatie

| HTTP | Betekenis in StudyMemora |
|---|---|
| 400 | Ontbrekende of verkeerd getypeerde invoer, ongeldig nieuw wachtwoord of onleesbare JSON. |
| 401 | Ontbrekende, ongeldige of verlopen JWT bij beschermde gegevens, verkeerde inloggegevens of een verkeerd bevestigingswachtwoord. |
| 403 | Geldige identiteit zonder de vereiste rol of eigendom, of een geblokkeerd account na correcte wachtwoordcontrole. |
| 404 | Het gevraagde profiel of de gevraagde set bestaat niet. |
| 429 | De loginlimiet is bereikt. De bestaande `Retry-After` blijft behouden. |
| 500 | Onverwachte serverfout met een algemene foutmelding. |

De middleware gebruikt bij een geweigerde Bearer-sessie `WWW-Authenticate: Bearer realm="StudyMemora"`. Bij een ongeldig of verlopen Bearer-token komt daar `error="invalid_token"` bij. CORS maakt deze header leesbaar voor de frontend. De frontend verwijdert alleen de huidige sessie als deze wordt afgewezen. Een fout wachtwoord bij profielbeheer en een 403 laten de sessie intact.

Publieke gegevens blijven zonder geldige JWT anoniem toegankelijk. Een privéset vereist een geldige JWT en de juiste eigenaar. Voor het wijzigen, verwijderen en wisselen van zichtbaarheid controleert de server de eigenaar vóór de eerste schrijfactie.

### Aangepaste regressiecontroles

- AUTH-01 en AUTH-02 verwachten voortaan 401 bij een geweigerde JWT, ook op het profiel en bij het lezen van een privéset.
- De fictieve geblokkeerde gebruiker van AUTH-03 bevat nu de bestaande testhash. De test blijft 403 bij een correct wachtwoord en vervolgens 429 eisen. Een verkeerd wachtwoord blijft 401 geven, ook voor een geblokkeerd account.
- AUTH-04 en de bijbehorende Postman-collectie verwachten 401 bij ontbrekende of ongeldige authenticatie. Een geldige student op een adminroute en een andere eigenaar krijgen nog steeds 403. De controles op claims, rollen en handtekeningen blijven actief.
- AUTH-05 en de bijbehorende collectie behouden hun verwachtingen. AUTH-06 test onder meer de challenge, het onderscheid met wachtwoordfouten, de frontendreactie en de foutresponses.

### Minimale bewijsvoering

Voer beide commando's in PowerShell uit vanuit de **hoofdmap van de repository**. Het eerste voert alle regressietests uit.

```powershell
node --test --test-reporter=tap backend/test/auth-01.test.js backend/test/auth-02.test.js backend/test/auth-03.test.js backend/test/auth-04.test.js backend/test/auth-05.test.js backend/test/auth-06.test.js
```

Het tweede start de bestaande geïsoleerde Express-testserver op `127.0.0.1:3106`, voert de HTTP-controles uit en sluit de server zelf af. De fictieve accounts, testhash en sleutel bestaan alleen tijdens de uitvoering. Bij een afwijkende status eindigt het script met exitcode 1.

```powershell
node backend/scripts/auth-06-check.js
```

Leg de centrale middleware in `backend/src/middleware/auth.js` van `rejectBearer` tot en met de rolcontrole, het testtotaal en de ene HTTP-tabel vast. Postman en een afzonderlijk draaiende backend zijn hiervoor niet nodig.
