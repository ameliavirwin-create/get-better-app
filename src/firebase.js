import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDaA1_AgfmuD8aZbLXbehWmK8l3VLv5ers",
  authDomain: "get-better-bitch.firebaseapp.com",
  projectId: "get-better-bitch",
  storageBucket: "get-better-bitch.firebasestorage.app",
  messagingSenderId: "533777766860",
  appId: "1:533777766860:web:2bc6c95bad0a19ea26e569"
};

const app = initializeApp(firebaseConfig);

// THIS is what your ERP needs
export const db = getFirestore(app);
