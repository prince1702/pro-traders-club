import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAKZyHeY0oT0ZzD548urNz6pH-q1CV-C5o",
  authDomain: "pro-trader-club-87f5.firebaseapp.com",
  projectId: "pro-trader-club-87f5",
  storageBucket: "pro-trader-club-87f5.firebasestorage.app",
  messagingSenderId: "334599778661",
  appId: "1:334599778661:web:80579429c1bf987455318c"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
