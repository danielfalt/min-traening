// Forbindelsen til Firebase. Resten af appen kender kun window.FB
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,browserPopupRedirectResolver,signInAnonymously,signInWithPopup,linkWithPopup,signInWithCredential,GoogleAuthProvider,signOut} from 'firebase/auth';
import {initializeFirestore,doc,collection,setDoc,deleteDoc,onSnapshot,query,orderBy,limit} from 'firebase/firestore';
const app=initializeApp({apiKey:'AIzaSyCsutD2i6hpTwyX2lcjGmso1JQJcNNBlSA',authDomain:'min-traening-390b4.firebaseapp.com',projectId:'min-traening-390b4',storageBucket:'min-traening-390b4.firebasestorage.app',messagingSenderId:'71501953821',appId:'1:71501953821:web:41294641cb70e078087ff4'});
const auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence],popupRedirectResolver:browserPopupRedirectResolver});
const fs=initializeFirestore(app,{ignoreUndefinedProperties:true});
const M={includeMetadataChanges:true};
// Firestore kan ikke gemme lister i lister, så opsætningen gemmes som tekst
const ud=(p,v)=>p==='config/main'?{json:JSON.stringify(v)}:v,ind=(p,v)=>p==='config/main'&&v?.json?JSON.parse(v.json):v;
const snap=(p,s)=>({id:s.id,exists:s.exists(),data:()=>ind(p,s.data()),metadata:s.metadata});
// hver bruger har sin egen private mappe
function mappe(uid){const r='users/'+uid+'/';return{
  doc:p=>({set:v=>setDoc(doc(fs,r+p),ud(p,v)),delete:()=>deleteDoc(doc(fs,r+p)),onSnapshot:(ok,fejl)=>onSnapshot(doc(fs,r+p),M,s=>ok(snap(p,s)),fejl)}),
  collection:p=>({orderBy:(f,d)=>({limit:n=>({onSnapshot:(ok,fejl)=>onSnapshot(query(collection(fs,r+p),orderBy(f,d),limit(n)),M,s=>ok({docs:s.docs.map(x=>snap(p+'/x',x)),metadata:s.metadata}),fejl)})})})}}
const g=new GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});
window.FB={klar:auth.authStateReady(),
  bruger(){const u=auth.currentUser;return u&&{id:u.uid,gemt:!u.isAnonymous,mail:u.email||u.providerData[0]?.email||''}},
  async open(opret){await auth.authStateReady();let u=auth.currentUser;if(!u){if(!opret)return null;u=(await signInAnonymously(auth)).user}return mappe(u.uid)},
  // 'gemt': samme bruger, nu med Google. 'skiftet': en anden, tidligere gemt bruger
  async google(){const u=auth.currentUser;if(!u){await signInWithPopup(auth,g);return'skiftet'}
    try{await linkWithPopup(u,g);return'gemt'}catch(e){const c=e.code==='auth/credential-already-in-use'&&GoogleAuthProvider.credentialFromError(e);if(!c)throw e;await signInWithCredential(auth,c);return'skiftet'}},
  ud:()=>signOut(auth)};
