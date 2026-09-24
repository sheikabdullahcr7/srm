import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBRT0JATujqeQi3KmqzwZr2PKq4B1GI_Ug",
  authDomain: "srm-service-796d4.firebaseapp.com",
  projectId: "srm-service-796d4",
  storageBucket: "srm-service-796d4.firebasestorage.app",
  messagingSenderId: "148201794955",
  appId: "1:148201794955:web:a93fdd30772093e8f7138e"
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
