import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyApegsQKwBIrK8kmrqBjxioOUJRWyIvh4A",
  authDomain: "signalix-5c646.firebaseapp.com",
  projectId: "signalix-5c646",
  storageBucket: "signalix-5c646.firebasestorage.app",
  messagingSenderId: "426287248452",
  appId: "1:426287248452:web:8f9635b599fc139c923811",
  measurementId: "G-96HZH2KSZB"
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export { app, auth, db, googleProvider };
