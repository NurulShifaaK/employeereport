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

## Firebase — already set up ✅
Project **workstatus-d4c55** is created and connected:
- Firestore database (asia-south1, Mumbai) with security rules published
- Anonymous sign-in enabled (no login screen for users)
- Web app registered, keys already in `js/firebase-config.js`

## Put it online (one time, ~3 minutes)
Open a terminal in this folder and run:
```
npm install -g firebase-tools
firebase login
firebase deploy
```
You'll get a link: **https://workstatus-d4c55.web.app** — share it with the other 3 people,
open **Team** and add the 4 names once.

To test on your computer before deploying: `npx serve .` then open http://localhost:3000

## Daily use
- **Add Status** → choose name, date is today, type work, Save.
- **Reports** → filter by person / dates / search → **Excel** or **PDF**.

## Cost
Free on Firebase's Spark plan — 4 people × 1 entry a day is far under the free limits.
