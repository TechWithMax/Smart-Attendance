# Facial-Recognition-Attendance

Face-verified attendance for Enterprise Group and its subsidiaries. Employees clock in/out from their phones, and only from an assigned office.

Status: **backend** (`server/`) and **mobile-first web client** (`client/`). Backend routes that use MongoDB have not yet been exercised against a live database.

## How a clock-in is decided

1. `POST /api/attendance/challenge` → the server picks which way to turn the head (`turn_left` / `turn_right`) and issues a one-time challenge.
2. On the phone the employee takes **two photos**: one facing the camera, one with the head turned the requested way. Each still is analysed on the device (face-api.js: 128-d descriptor + head yaw). Photos are never uploaded or stored. Then they tap **Verify**; GPS is read at that moment.
3. `POST /api/attendance/punch` → the **server** re-checks everything:
   - challenge is unused and unexpired (consumed atomically → no replay)
   - photo 1 is frontal and photo 2 is turned the requested way; the two are not identical
   - photo 1's descriptor vs the employee's AES-256-GCM-encrypted template (distance ≤ `FACE_MATCH_THRESHOLD`); photo 2 must be the same person as photo 1 (≤ `FACE_TURN_THRESHOLD`)
   - **location: allowed if EITHER** the request IP is in one of the employee's assigned offices' company-network ranges, **OR** a fresh, accurate GPS fix is inside an assigned office's radius
   - in/out sequence and minimum interval
4. Every rejected attempt is stored with a reason; 5 failed face/pose attempts in 15 min lock the employee out.

Enrolment is the same style: three photos facing the camera, with consent.

### Automatic clock-out and inactivity sign-out
- **Auto clock-out:** anyone still clocked in is clocked out automatically at `AUTO_CLOCKOUT_TIME` (default `18:00` in `TIMEZONE`; set `off` to disable). The record is timestamped at 18:00 exactly, marked `auto`, and counts as the day's one clock-out. It is applied by a sweep that runs every minute while the server is awake **and** before any clock-in, history or report request, so it is still correct if the free Render server was asleep at 18:00. A clock-in after 18:00 (evening shift) is closed at 18:00 the next day.
- **Inactivity sign-out:** the web app signs everyone out after 30 minutes without interaction, with a one-minute warning. This is enforced in the browser; the login token itself still lasts 12 hours.

### Known limits (be honest with stakeholders)
- Head yaw is measured on the phone and reported to the server. The server enforces one-time random challenges and does the face matching itself, but a determined attacker with a modified client could fake the pose numbers. A printed photo cannot turn its head, which is what the second photo catches; a video replay on a second device could still fool it. For high-assurance needs, add server-side/vendor liveness later.
- Browser GPS can be spoofed on rooted phones. That is why the network check exists and wins when both match.
- The network check uses `req.ip`. Set `TRUST_PROXY` to the number of proxies in front of the API, otherwise it sees the proxy's IP (or can be fooled by `X-Forwarded-For`).
- Browsers cannot read the Wi-Fi name, so "company network" means the office's **public egress IP / VPN range**.
- Face templates are biometric personal data: get written consent (enforced at enrolment), set a retention policy, and check local law (e.g. Ghana Data Protection Act 2012).

## Model

Group → **Subsidiary** → **Office** (GPS circle + CIDR ranges) → **Employee** (assigned to one or more offices of their subsidiary).
Roles: `super_admin` (group-wide), `hr_admin` (own subsidiary), `employee`.

## Run

```bash
# 1) API
cd server && cp .env.example .env && npm install && npm run dev      # :4000
# 2) Web app (proxies /api to :4000)
cd client && npm install && npm run dev                               # :5173
```

Camera access needs **HTTPS** on phones (localhost is exempt). For phone testing use a tunnel/deployed HTTPS URL. Face models ship inside the npm package and are copied to `client/public/models` automatically (no CDN).

Client screens: sign-in, forced password change, face registration with consent, clock in/out (liveness prompts → face → GPS), history; admins also get reports + CSV export, employees (add/import/reset/erase face), offices (GPS, network ranges, CSV import) and subsidiaries.

### Backend only

```bash
cd server
cp .env.example .env     # set JWT_SECRET, FACE_ENC_KEY, bootstrap admin
npm install
npm run dev
npm test
```

The first super admin is created from `BOOTSTRAP_ADMIN_*` on an empty database and must change its password on first sign-in.

## API (all under `/api`, bearer token)

| | |
|---|---|
| `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password` | |
| `GET/POST/PATCH /subsidiaries` | create/edit: super admin |
| `GET/POST/PATCH /offices`, `POST /offices/import` | CSV: `subsidiary_code,name,code,address,lat,lng,radius_m,cidrs,allow_gps,allow_network` (`cidrs`/`allow_network` optional; network check is off unless `allow_network` is true; blank cells keep saved values) |
| `GET/POST/PATCH /users`, `POST /users/import`, `POST /users/:id/reset-password`, `DELETE /users/:id/face` | CSV: `employee_id,name,email,subsidiary_code,office_codes,role` |
| `GET /face/status`, `POST /face/enroll` | self-enrol once, with consent, 3–8 samples |
| `POST /attendance/challenge`, `POST /attendance/punch`, `GET /attendance/me` | employee |
| `GET /attendance`, `GET /attendance/export.csv` | admin; filters `from,to,office,user,subsidiary,status` |

CSV imports take the raw CSV as the request body (`Content-Type: text/csv`); good rows are saved and bad rows reported by line.

## Deploy: Render (API) + Vercel (web app)

The MongoDB connection string is entered **only in Render's dashboard**, never in code or chat.

### 1. MongoDB
Create a database (e.g. MongoDB Atlas). Create a database user, and under *Network Access* allow Render to connect (`0.0.0.0/0` is the simple option on Render's standard plans; the user/password protects it). Copy the connection string.

### 2. Render (backend)
1. Render → **New → Blueprint** → pick this repo. It reads `render.yaml` (service `attendance-api`, root `server/`).
2. When prompted, fill in:
   - `MONGODB_URI`: your connection string
   - `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD`: the first super admin (you must change the password on first sign-in)
   - `CLIENT_ORIGIN`: your Vercel URL (you can leave a placeholder and edit it after step 3)
3. `JWT_SECRET` and `FACE_ENC_KEY` are generated for you. **Never change `FACE_ENC_KEY` after people enrol**: stored face templates would become unreadable.
4. After deploy, `https://<service>.onrender.com/api/health` should return `{"ok":true}`.

`TRUST_PROXY=1` is preset so the server sees each phone's real IP (required for the company-network check).
The free plan works for development but sleeps after ~15 min idle, so the first request then takes 30-60 s. Upgrade to **Starter** (change `plan` in `render.yaml` or pick it in the dashboard) before real employees use it.

### 3. Vercel (frontend)
1. Vercel → **Add New Project** → this repo → set **Root Directory** to `client`.
2. Add the environment variable `VITE_API_URL` = your Render URL (e.g. `https://attendance-api.onrender.com`, no trailing slash).
3. Deploy. Then put the Vercel URL into Render's `CLIENT_ORIGIN` (no trailing slash) and let Render redeploy.

Phones get camera access automatically because both sites are HTTPS. Share the Vercel URL with employees; they can "Add to Home Screen".

## Branding

The UI uses the Enterprise Group logo and its maroon (`#7E0B32`, sampled from the logo). Brand assets live in `client/public/brand/` (transparent PNGs made from `client/brand-source-logo.jpg`) plus the app icons in `client/public/`. Colours are CSS variables at the top of `client/src/styles.css`. If you have the official logo as SVG or a larger file, replace the PNGs in `client/public/brand/` for sharper output.
#   S m a r t - A t t e n d a n c e  
 #   S m a r t - A t t e n d a n c e  
 #   S m a r t - A t t e n d a n c e  
 #   S m a r t - A t t e n d a n c e  
 #   S m a r t - A t t e n d a n c e  
 #   S m a r t - A t t e n d a n c e - W e b  
 