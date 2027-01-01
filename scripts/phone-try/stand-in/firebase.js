// Stands in for src/lib/firebase.ts, firebaseApp.ts, firestoreLite.ts and the Firebase packages other than Firestore:
// the practice page is "signed in" as nobody real, and a chosen photo stays in the page.
import { getFirestore } from "firebase/firestore";
const user = { uid: "practice", email: "shop@example.com", displayName: "Practice", photoURL: null, getIdToken: async () => "practice" };
export const app = { options: { storageBucket: "practice" } }, appCheck = null, authState = { loaded: true };
export const db = getFirestore(), liteDb = db;
export const auth = { currentUser: user };
export class GoogleAuthProvider { setCustomParameters() {} addScope() {} static credential() { return {}; } }
export const googleProvider = new GoogleAuthProvider();
export const getAuth = () => auth, initializeApp = () => app, getApp = () => app;
export const onAuthStateChanged = (_auth, next) => { queueMicrotask(() => next(user)); return () => {}; };
export const signInWithPopup = async () => ({ user }), signInWithCredential = signInWithPopup, signInWithEmailLink = signInWithPopup, signOut = async () => {}, sendSignInLinkToEmail = async () => {}, isSignInWithEmailLink = () => false;
export const getToken = async () => ({ token: "" });
// Storage
const files = new Map();
export const getStorage = () => ({}), ref = (_s, path) => ({ fullPath: path });
const keep = (at, file) => { files.set(at.fullPath, URL.createObjectURL(file)); return { ref: at }; };
export const uploadBytes = async (at, file) => keep(at, file);
export const uploadBytesResumable = (at, file) => { const done = Promise.resolve(keep(at, file)); return Object.assign(done, { on: (_e, _n, _f, ok) => { void done.then(() => ok?.()); return () => {}; }, snapshot: { ref: at }, cancel() {} }); };
export const getDownloadURL = async (at) => files.get(at.fullPath) || "", deleteObject = async () => {};
export const getDatabase = () => ({}), ReCaptchaEnterpriseProvider = class {}, initializeAppCheck = () => null;
export const legacyApp = app, legacyDb = {}, legacyAuth = auth;
