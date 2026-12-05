# SuperCalendar — Annual Calendar (Google Sheets Style)

A free-to-host personal calendar web app modeled directly after the Google Sheets **Annual Calendar** template (`Year` overview + monthly sheets `January`–`December`), powered by **Next.js** (Vercel) and **Firebase Auth + Cloud Firestore**.

## Features

- **Exact Google Sheets Look**:
  - **`Year` sheet**: Deep `#004561` canvas, 3×4 grid of 12 months (`JANUARY`–`DECEMBER`), white bold headers with bottom rules, dotted weekday dividers (`S M T W T F S`), and the large vertical rotated year on the right. Clicking any month opens that month's sheet.
  - **Monthly sheets (`January`–`December`)**: `#F3F3F3` sheet surface, `MONTH YEAR` 24pt bold header, `SUNDAY`–`SATURDAY` column headers, black-ruled date rows and expandable multi-line day text boxes, red/black text color formatting, and bottom notes row.
- **Multi-Year Tabs + `+ Add Year`**:
  - Switch between years in the top Year bar, or click **Add Year** (`+`) to add any year (verified accurate across `1900–2150+`, including leap-year rules such as `2028` and non-leap `2100`).
  - Newly added years start with all blank day cells and accurate dates for that year.
- **Per-User Firebase Auth & Firestore Isolation**:
  - Google Sign-In (`Sign in with Google`).
  - Every user's data is stored privately under `users/{uid}/years/{year}` (enforced by `firestore.rules`).
  - On first sign-in, `bak2skool33@gmail.com` and `allenmyshae@gmail.com` are automatically seeded with the 2026 calendar data (`August`–`December` pre-filled, `January`–`July` blank). Each account stores its own independent copy so edits diverge safely.
- **Print Support**:
  - Click **Print** (or press `Ctrl+P` / `Cmd+P`) to print the active `Year` or `Month` sheet cleanly without app toolbars.

---

## Setup & Deployment (Firebase + Vercel)

### 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project (Spark free plan works great).
2. **Enable Google Sign-In**:
   - Go to **Build → Authentication → Get started → Sign-in method**.
   - Enable **Google** and choose a project support email.
3. **Create Firestore Database**:
   - Go to **Build → Firestore Database → Create database** (Start in production mode).
   - Deploy the included [`firestore.rules`](./firestore.rules) (via `firebase deploy --only firestore:rules` or paste into the Rules tab in Firebase Console).
4. **Register a Web App**:
   - Go to **Project Settings → Your apps → Add app (`</>`)**.
   - Copy the `firebaseConfig` values into `.env.local` (see `.env.example`).

```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_FIREBASE_* values in .env.local
```

### 2. Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. (If `.env.local` is not configured yet, the login page offers a **Local UI Preview** mode to test the seeded 2026 and blank views in memory.)

### 3. Deploy Free on Vercel
1. Push this repo to GitHub (or run `vercel` from this folder).
2. Import the project in [Vercel](https://vercel.com/) (free Hobby plan).
3. Add the 6 `NEXT_PUBLIC_FIREBASE_*` environment variables in Vercel Project Settings → Environment Variables.
4. Deploy!
5. **Important**: In **Firebase Console → Authentication → Settings → Authorized domains**, add your Vercel domain (e.g. `your-app.vercel.app`) so Google Sign-In works on the live site.
