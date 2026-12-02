# mtester.dev – Teendők

Todo alkalmazás bejelentkezéssel: Vite/React frontend, Express backend, PostgreSQL adatbázis, Docker Compose, valamint CI/CD GitHub Actions-szel. Élesben a `https://mtester.dev` címen fut az Oracle Cloud szerveren, a Nginx Proxy Manager mögött.

```text
böngésző ──https──> NPM ──> mtester-frontend (Nginx) ──/api──> backend (Express) ──> db (PostgreSQL)
```

## Felépítés

| Mappa / fájl | Tartalom |
| --- | --- |
| `frontend/` | Vite + React + TypeScript; Nginx multi-stage image, ami a `/api` kéréseket a backendnek továbbítja |
| `frontend/tests/` | Vitest unit tesztek (komponensek, API kliens, segédfüggvények) |
| `frontend/playwright/` | Playwright E2E tesztek a teljes stackre (adatbázis + backend + frontend) |
| `backend/` | Express 5 API: regisztráció, belépés, todo CRUD; `node --test` unit tesztek |
| `docker-compose.yml` | Éles stack a szerveren (image-ek a Docker Hubról) |
| `docker-compose.local.yml` | Helyi próba forrásból buildelve |
| `.github/workflows/ci.yml` | Lint, build, unit és E2E tesztek |
| `.github/workflows/cd.yml` | Tesztek → image build és push (amd64 + arm64) → deploy SSH-n |

### API

| Végpont | Leírás |
| --- | --- |
| `POST /api/auth/register` | Regisztráció (`username`, `password`), utána be is lép |
| `POST /api/auth/login` | Belépés; a JWT httpOnly, SameSite=Lax sütiben érkezik |
| `POST /api/auth/logout` | Kilépés (süti törlése) |
| `GET /api/auth/me` | A bejelentkezett felhasználó |
| `GET /api/todos` | A saját feladatok listája |
| `POST /api/todos` | Új feladat (`title`) |
| `PATCH /api/todos/:id` | Módosítás (`title` és/vagy `completed`) |
| `DELETE /api/todos/:id` | Törlés |
| `GET /api/health` | Állapot (adatbázissal együtt) |

Biztonság: bcrypt jelszó-hash (12 kör), a token 7 napig érvényes, a belépés és a regisztráció IP-nként 15 percenként 20 kérésre korlátozva. Minden lekérdezés a felhasználó azonosítójára szűr, így más feladatait senki nem látja és nem módosíthatja.

## 1. Helyi beállítás (egyszer)

Kell hozzá Node.js 24 és Yarn (`corepack enable yarn`).

```bash
cd backend && yarn install     # létrehozza a backend/yarn.lock fájlt – ezt commitold!
cd ../frontend && yarn install
```

> A `backend/yarn.lock` még nincs a repóban: az első `yarn install` hozza létre. Commit nélkül a CI (`--frozen-lockfile`) és a Docker build is elhasal.

### Fejlesztés

```bash
# adatbázis (Docker Desktop)
docker run --rm -d --name todo-db -p 5432:5432 \
  -e POSTGRES_USER=todo -e POSTGRES_PASSWORD=todo -e POSTGRES_DB=todo postgres:17-alpine

# backend (új terminál)
cd backend
DATABASE_URL=postgres://todo:todo@localhost:5432/todo JWT_SECRET=dev-secret-legalabb-32-karakter-hosszu yarn dev

# frontend (új terminál) – a /api kéréseket a Vite a localhost:3000-re továbbítja
cd frontend && yarn dev
```

Windows PowerShellben a környezeti változókat így add meg: `$env:DATABASE_URL="postgres://todo:todo@localhost:5432/todo"; $env:JWT_SECRET="dev-secret-legalabb-32-karakter-hosszu"; yarn dev`.

A teljes stack egyben, ahogy élesben fut: `docker compose -f docker-compose.local.yml up --build`, majd `http://localhost:8080`.

### Tesztek

```bash
cd backend && yarn test:unit
cd frontend && yarn lint && yarn build && yarn test:unit
cd frontend && yarn playwright install chromium && yarn test:e2e   # kell hozzá a futó adatbázis
```

Az E2E tesztek maguk indítják a backendet és a Vite dev szervert (`playwright.config.ts` → `webServer`).

| Szint | Hol | Mit ellenőriz |
| --- | --- | --- |
| Unit (backend) | `backend/test/*.test.js` | validáció, API végpontok memóriás tárolóval, jogosultság, rate limit |
| Integrációs | `backend/test/pgRepo.integration.test.js` | a valódi SQL egy valódi PostgreSQL-en; csak `DATABASE_URL` mellett fut |
| Unit (frontend) | `frontend/tests/` | komponensek (belépés, feladat, feladatlista hibaágai), API kliens |
| E2E | `frontend/playwright/` | teljes felhasználói folyamatok böngészőben |
| Smoke | `cd.yml` → `smoke` job | deploy után az élő oldal: health, főoldal, védett API |

Az integrációs teszt helyben: `DATABASE_URL=postgres://todo:todo@localhost:5432/todo yarn test:unit` a `backend` mappában.

## 2. Docker Hub és GitHub

1. **Docker Hub token:** Account settings → Personal access tokens → *Read & Write* jogú token.
2. **Repó:** hozz létre egy új GitHub repót, és töltsd fel a projektet (a `backend/yarn.lock`-kal együtt).
3. **Deploy kulcs** – a szerveren, egy külön kulcspár csak a GitHubnak:

   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C github-actions-deploy
   cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys
   cat ~/.ssh/github_deploy          # ezt másold a SERVER_SSH_KEY secretbe
   rm ~/.ssh/github_deploy           # a privát kulcs ezután csak a GitHubon legyen
   ssh-keygen -lf /etc/ssh/ssh_host_ecdsa_key.pub | cut -d' ' -f2     # → SERVER_SSH_FINGERPRINT (ECDSA!)
   ```

4. **Secrets** (Settings → Secrets and variables → Actions → New repository secret):

   | Secret | Érték |
   | --- | --- |
   | `DOCKER_HUB_USERNAME` | Docker Hub felhasználónév |
   | `DOCKER_HUB_ACCESS_TOKEN` | az 1. pontban létrehozott token |
   | `SERVER_HOST` | `92.5.63.111` (vagy `mtester.dev`) |
   | `SERVER_USER` | `miki` |
   | `SERVER_SSH_KEY` | a deploy privát kulcs teljes tartalma |
   | `SERVER_SSH_FINGERPRINT` | a szerver host key ujjlenyomata (`SHA256:…`); így a workflow ellenőrzi, hogy tényleg a te szervered válaszol |

## 3. A szerver előkészítése (egyszer)

A régi mtester projekt a `/opt/docker/mtester` mappában fut. Az új stack ugyanide kerül, ugyanazzal a projektnévvel (`mtester`) és ugyanazzal a frontend konténernévvel (`mtester-frontend`). Így az NPM proxy hostot nem kell módosítani.

```bash
cd /opt/docker/mtester
mkdir -p ~/mtester-regi && mv frontend backend docker-compose.yml ~/mtester-regi/   # a régi forrás mentése

cp /dev/null .env && chmod 600 .env
cat >> .env <<EOF
DOCKER_HUB_USERNAME=<docker hub neved>
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 32)
EOF
cat .env    # ellenőrzés
```

A régi konténerek addig futnak tovább, amíg az első deploy le nem cseréli őket.

Az NPM-ben a `mtester.dev` proxy hostnál maradjon bekapcsolva a **Force SSL**, mert élesben a bejelentkezési süti csak HTTPS-en megy át (`COOKIE_SECURE=true`).

## 4. CI/CD folyamat

```text
push a dev ágra / PR a main ágra ──> CI: backend teszt ┐
                                         frontend lint, build, unit ┴─> E2E (PostgreSQL service)

push a main ágra ──> CD: CI (újrahívva) ──> image build + push (frontend, backend; amd64 + arm64)
                                            ──> docker-compose.yml másolása a szerverre
                                            ──> docker compose pull && up -d
```

- A deploy csak sikeres tesztek után indul (`publish: needs: test`, `deploy: needs: publish`).
- Minden image két taget kap: `latest` és a commit SHA.
- A szerver ARM-os, a GitHub runner x86-os: a Dockerfile-ok a fordítást a runner natív platformján végzik (`--platform=$BUILDPLATFORM`), és csak a kész fájlokat másolják az arm64 image-be, így a build gyors marad.

Javasolt munkamenet: fejlesztés a `dev` ágon → PR a `main`-re (lefut a CI) → merge → automatikus deploy.

### Ellenőrzés az első deploy után

```bash
cd /opt/docker/mtester
docker compose ps                     # frontend, backend, db: Up (db: healthy)
docker compose logs --tail=50 backend # "Backend fut: http://0.0.0.0:3000"
curl -s https://mtester.dev/api/health
```

### Visszaállás egy korábbi verzióra

```bash
cd /opt/docker/mtester
echo "IMAGE_TAG=<korábbi commit SHA>" >> .env
docker compose pull && docker compose up -d
```

Ha újra a legfrissebbet akarod, töröld az `IMAGE_TAG` sort.

### Adatbázis mentése

```bash
docker compose exec -T db pg_dump -U todo todo > ~/todo-$(date +%F).sql
```

## Hibakeresés

| Tünet | Ellenőrizd |
| --- | --- |
| CI: `Some specified paths were not resolved` vagy a lockfile hibája | a `backend/yarn.lock` commitolva van-e |
| Deploy: `ssh: handshake failed` / `unable to authenticate` | a `SERVER_SSH_KEY` a teljes privát kulcs-e (az első és utolsó sorral), és a publikus párja benne van-e az `authorized_keys`-ben |
| Deploy: `required variable ... is missing` | a szerveren létezik-e és ki van-e töltve a `/opt/docker/mtester/.env` |
| `pull access denied` | jó-e a `DOCKER_HUB_USERNAME`; privát Docker Hub repónál a szerveren is kell `docker login` |
| 502 Bad Gateway | `docker compose ps`, és rajta van-e a `mtester-frontend` a `nginx-proxy-network`-ön |
| Belépés után azonnal kilép | HTTPS-en nyitod-e meg az oldalt (a süti `Secure`) |
| `Túl sok próbálkozás` | 15 percen belül több mint 20 belépés/regisztráció jött egy IP-ről |
