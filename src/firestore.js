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

// this is the actual database you’ll use
export const db = getFirestore(app);

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "firebase/firestore";

const erpRef = collection(db, "erp");

export async function getERPItems() {
  const snap = await getDocs(erpRef);
  return snap.docs.map(d => ({
    id: d.id,
    ...d.data(),
  }));
}

export async function addERPItem(item) {
  return addDoc(erpRef, {
    ...item,
    createdAt: serverTimestamp(),
  });
}

export async function updateERPItem(id, data) {
  return updateDoc(doc(db, "erp", id), data);
}

export async function deleteERPItem(id) {
  return deleteDoc(doc(db, "erp", id));
}
getDocs(collection(db, "erp")).then(snap => {
  console.log("ERP items in Firebase:", snap.docs.length);
});