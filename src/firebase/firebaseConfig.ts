// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA08mCKjympByMTBOwPr6jLLjnrCwryI4c",
  authDomain: "cafegraphic-final-project.firebaseapp.com",
  projectId: "cafegraphic-final-project",
  storageBucket: "cafegraphic-final-project.firebasestorage.app",
  messagingSenderId: "318056874508",
  appId: "1:318056874508:web:3c6dce27650785210ba429",
  measurementId: "G-LJ6GDJL2NG",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
