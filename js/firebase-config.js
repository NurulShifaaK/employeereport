// 1. Go to https://console.firebase.google.com → Create project
// 2. Project settings → "Your apps" → Add Web app (</>) → copy the config here
// 3. Build → Firestore Database → Create database
// 4. Build → Authentication → Sign-in method → enable "Anonymous"
//
// While apiKey is still "YOUR_API_KEY" the site runs in DEMO MODE (data saved in this browser only).

export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "000000000000",
  appId: "YOUR_APP_ID"
};
