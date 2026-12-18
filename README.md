# Filmelo Media — CMS

A complete, production-ready Agency Management System with three role-based portals.

---

## 🏗️ Tech Stack

| Layer    | Technology                              |
|----------|-----------------------------------------|
| Frontend | React 18 + Vite + React Router v6       |
| Backend  | Node.js + Express                       |
| Database | PostgreSQL via Neon (serverless)        |
| Auth     | JWT + bcryptjs                          |
| Email    | Nodemailer (SMTP)                       |
| Deploy   | Vercel (frontend), Railway (backend)     |

---

## 📁 Structure

```
filmelo-cms/
├── backend/          ← Express API
│   ├── db/schema.js  ← DB init + pool
│   ├── middleware/   ← JWT auth
│   ├── routes/       ← All API routes
│   ├── index.js      ← Entry point
│   └── .env.example
└── frontend/         ← React app
    ├── src/
    │   ├── pages/
    │   │   ├── admin/        ← Admin portal
    │   │   ├── professional/ ← Professional portal
    │   │   └── client/       ← Client portal
    │   ├── components/       ← Shared UI
    │   ├── context/          ← Auth context
    │   └── utils/api.js      ← API client
    └── .env.example
```

---

## ⚡ Local Setup (Fedora Linux)

### 1. Clone & install

```bash
# Backend
cd backend
cp .env.example .env        # fill in your values
npm install
node index.js               # or: npm run dev (with nodemon)

# Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 2. Configure backend `.env`

```env
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/filmelo_cms?sslmode=require
JWT_SECRET=change_this_to_something_long_and_random
FRONTEND_URL=http://localhost:5173
PORT=5000
NODE_ENV=development

# Optional — for password reset emails:
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your_google_app_password
```

### 3. Configure frontend `.env`

```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Set up the super admin

The server creates one super admin account (`SUPER_ADMIN_EMAIL`) with no password. Its owner chooses one from a private link that works once.

```bash
TOKEN=$(openssl rand -hex 32)
printf %s "$TOKEN" | sha256sum        # put this in SUPER_ADMIN_SETUP_HASH
echo "http://localhost:5173/setup#$TOKEN"   # open this, keep it private
```

Also set `SUPER_ADMIN_SETUP_UNTIL` to a date after which the link stops working.

Then sign in at `http://localhost:5173/login`.

---

## 🚀 Vercel Deployment

### Backend

1. Create a new Vercel project pointing to `./backend`
2. Add all environment variables from `.env.example`
3. Set **Root Directory** = `backend`
4. Framework = **Other**

### Frontend

1. Create a new Vercel project pointing to `./frontend`
2. Add `VITE_API_URL=https://your-backend.vercel.app/api`
3. Set **Root Directory** = `frontend`
4. Framework = **Vite**

---

## 🎨 Art

- `frontend/public/art`: original 3D objects, modelled and rendered in Blender for Filmelo. The source is `design/art/scene.py`.
- `frontend/src/lib/art.js` decides which object a brand gets, from its industry and name.
- Landscape credits: `frontend/public/scenes/CREDITS.md`.

---

## 📱 Mobile app

- **Android:** `frontend/public/app/Filmelo.apk` (also served at `/app/Filmelo.apk`). Source and build script: `mobile/android`.
- **iPhone:** open the site in Safari, Share, Add to Home Screen.
- The app opens the live site, so design changes reach it without a reinstall. Rebuild only to change the icon, name or address.
- The signing key is private. Never commit it; without it, updates can't install over the existing app.

---

## 👤 Portals & Roles

| Role           | Portal URL     | Access                                             |
|----------------|----------------|----------------------------------------------------|
| `admin`        | `/admin`       | Full access: clients, projects, tasks, reports, invoices, team, activity |
| `professional` | `/professional`| Their projects & tasks, reports (read/write), settings |
| `client`       | `/client`      | Their projects, published reports, invoices (read), settings |

### Super admin and private items

- One account is the super admin. It can mark clients, projects and deals as private, and limit activity entries to "hide the name" or "only me".
- Private items and everything under them are left out of every answer the server gives to anyone else, including counts, totals, search, notifications and exports.
- The rules live in `backend/lib/access.js`. Any new query that touches clients, projects or deals must use `visible()`.

### Brands, posting and ORION

- **Brands** (`brands` table) is one list made from clients and what ORION knows. `backend/lib/brands.js` decides who receives what: ad money for admins, ORION notes for the super admin.
- **Posting schedule** works out days from each brand's posting days. Only days someone touched are stored, in `posting`.
- **ORION** posts a copy of its brand data to `/api/orion/feed` every 10 minutes. The super admin approves the sender once in Settings, ORION. `/server.json`, made at build time, tells ORION where the server is.

### ORION is the source of brands

- Each feed makes or updates a client per ORION brand, a project per "Project <Month>" Trello card, and a task per numbered line (`backend/lib/orionsync.js`). Trello wins only when Trello changes; moves, owners and pay set in Filmelo stay.
- The first feed archived every earlier client and project (`archived_at`). Nothing was deleted: Brands, Archive brings any of it back. Lists use `current()`; invoices, pay and client logins ignore it.

### Creating users

- **Admin** creates all users from **Team** page (`/admin/team`). People can also ask to join on the sign-up page; an admin approves them there.
- Set role (`admin`, `professional`, `client`) on creation
- Link a `client` user to a client record so they see their data in the portal
- Users can reset passwords via "Forgot password" — reset links go to primary + backup email

---

## 🗃️ Database Tables

| Table            | Purpose                              |
|------------------|--------------------------------------|
| `users`          | All users (all roles)                |
| `clients`        | Client company records               |
| `projects`       | Projects linked to clients           |
| `project_members`| Many-to-many: projects ↔ users      |
| `tasks`          | Tasks linked to projects             |
| `task_comments`  | Comments on tasks                    |
| `reports`        | Performance reports (client-visible) |
| `invoices`       | Invoices with status tracking        |
| `activity_log`   | Audit trail of all actions           |
| `notifications`  | Per-user notification feed           |

---

## 🔑 Key Features

- ✅ JWT authentication with 7-day tokens
- ✅ Password reset via email + backup email
- ✅ Role-based access control on every route
- ✅ Kanban board + list view for tasks
- ✅ Task comments with real-time-like updates
- ✅ Report publishing — notifies client on publish
- ✅ Invoice tracking with mark-paid workflow
- ✅ Activity log (last 100 events)
- ✅ In-app notification bell
- ✅ Profile + password change in settings
- ✅ Responsive design (mobile-ready)

---

## 🔒 Security Notes

- Change `JWT_SECRET` to a long random string in production
- Use environment variables — never commit `.env`
- Neon DB enforces SSL by default
- All routes validate JWT before serving data
- Role enforcement on both frontend (redirect) and backend (middleware)
