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
JWT_EXPIRES_IN=7d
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
| POST | `/login` | Inloggen (retourneert JWT) |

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

- **Geldigheid:** 7 dagen (standaard)
- **Configuratie:** `JWT_EXPIRES_IN` in `.env`
- **Algoritme:** HS256

Als gebruikers na een uur uitgelogd worden, check:
1. Is `JWT_EXPIRES_IN` correct ingesteld?
2. Is `JWT_SECRET` stabiel (verandert niet bij restart)?
