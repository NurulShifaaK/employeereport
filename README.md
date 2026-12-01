# WorkStatus – Daily Work Report (Firebase)

A simple dashboard where 4 people (2 employees + 2 owners) add their daily work status.
No login screen — everyone just picks their name. Download reports as **Excel** or **PDF**.

**Stack:** plain HTML + CSS + JavaScript · Firebase Firestore (database) · Firebase Hosting (free) · Chart.js · SheetJS · jsPDF

## Files
```
index.html             – the page (sidebar, dashboard, add, reports, team)
css/style.css          – red & white theme
js/app.js              – all logic
js/firebase-config.js  – paste your Firebase keys here
firestore.rules        – database security rules
firebase.json          – hosting config
```

## Try it now (demo mode)
Open `index.html` with a local server, e.g. VS Code "Live Server", or:
```
npx serve .
```
Until you add Firebase keys it runs in demo mode with sample data saved only in your browser.

## Connect Firebase (10 minutes)
1. Go to https://console.firebase.google.com → **Add project**.
2. **Build → Firestore Database → Create database** (choose region `asia-south1` Mumbai).
3. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
   (This is invisible to users — no login screen — but stops strangers from writing to your database.)
4. **Project settings → Your apps → Web (</>)** → register app → copy the `firebaseConfig` into `js/firebase-config.js`.
5. Install the CLI and deploy:
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add        # pick your project
   firebase deploy
   ```
6. You get a link like `https://your-project.web.app` — share it with the other 3 people.
7. Open **Team** in the sidebar and add the 4 names once.

## Daily use
- **Add Status** → choose name, date is today, type work, Save.
- **Reports** → filter by person / dates / search → **Excel** or **PDF**.

## Cost
Free on Firebase's Spark plan — 4 people × 1 entry a day is far under the free limits.
