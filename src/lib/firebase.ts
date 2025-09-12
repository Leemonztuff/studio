// Import the functions you need from the SDKs you need
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
// IMPORTANT: Replace with your actual Firebase config object
const firebaseConfig = {
  "projectId": "studio-3089601081-efff5",
  "appId": "1:154644089358:web:e182673ce82520a1e40a5f",
  "storageBucket": "studio-3089601081-efff5.firebasestorage.app",
  "apiKey": "AIzaSyDt49GemL5gMB1_JdHlt-iuB0ym64_WSh0",
  "authDomain": "studio-3089601081-efff5.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "154644089358"
};

// Initialize Firebase
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };