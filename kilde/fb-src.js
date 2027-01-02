// Forbindelsen til Firebase. Resten af appen kender kun window.FB
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,browserPopupRedirectResolver,signInAnonymously,signInWithPopup,linkWithPopup,signInWithCredential,GoogleAuthProvider,signOut} from 'firebase/auth';
import {initializeFirestore,doc,collection,setDoc,deleteDoc,onSnapshot,query,orderBy,limit,where,getDocs,getDoc,updateDoc,writeBatch,serverTimestamp,deleteField,Timestamp} from 'firebase/firestore';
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
// ---------- Klub: delte data ligger under clubs/ og invites/, aldrig i den private mappe
const AL='ABCDEFGHJKMNPQRSTUVWXYZ23456789',kode=()=>{let o='';while(o.length<8)for(const b of crypto.getRandomValues(new Uint8Array(16)))if(b<248&&o.length<8)o+=AL[b%31];return o};
const me=()=>auth.currentUser.uid,kd=(...p)=>doc(fs,'clubs',...p),ck=()=>doc(fs,'users',me(),'config','klub');
// uden net svarer Firestore ikke, så giv op efter 12 sekunder
const vent=(p,ms=12000)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n({code:'unavailable'}),ms))]);
const nyt=(m,code)=>({name:m.name,avatarId:m.avatarId,face:m.face,head:m.head,weeklyGoal:m.weeklyGoal,pause:null,joinedAt:serverTimestamp(),code});
const klub={
  async opret(navn,tz,m){const c=doc(collection(fs,'clubs')).id,k=kode(),b=writeBatch(fs);
    b.set(kd(c),{name:navn,ownerId:me(),tz,code:k,createdAt:serverTimestamp()});b.set(doc(fs,'invites',k),{clubId:c});
    b.set(kd(c,'members',me()),nyt(m,k));b.set(ck(),{clubId:c,hide:!!m.hide});await vent(b.commit())},
  async join(k,m){const i=await vent(getDoc(doc(fs,'invites',k)));if(!i.exists())throw{code:'kode'};const c=i.data().clubId,b=writeBatch(fs);
    b.set(kd(c,'members',me()),nyt(m,k));b.set(ck(),{clubId:c,hide:!!m.hide});await vent(b.commit())},
  // cb får 'club', 'members' eller 'acts'. Tider er millisekunder i resten af appen
  lyt(c,cb,fejl){const o=(q,f)=>onSnapshot(q,M,s=>{if(!s.metadata.fromCache)f(s)},fejl),t=v=>v?.toMillis?.()??null;
    const a=[o(kd(c),s=>s.exists()&&cb('club',{name:s.data().name,ownerId:s.data().ownerId,tz:s.data().tz,code:s.data().code})),
      o(collection(fs,'clubs',c,'members'),s=>cb('members',Object.fromEntries(s.docs.map(d=>{const{code,...v}=d.data();return[d.id,{...v,joinedAt:t(v.joinedAt)}]})))),
      o(query(collection(fs,'clubs',c,'activities'),orderBy('endedAt','desc'),limit(100)),s=>cb('acts',s.docs.map(d=>{const{createdAt,...v}=d.data();return{...v,id:d.id,endedAt:t(v.endedAt)}}))),
      // beskeder må gerne fejle, uden at resten af klubben forsvinder
      onSnapshot(query(collection(fs,'clubs',c,'posts'),orderBy('createdAt','desc'),limit(40)),M,s=>{if(!s.metadata.fromCache)cb('posts',s.docs.map(d=>({...d.data(),id:d.id,createdAt:t(d.data().createdAt)??Date.now()})))},()=>cb('posts',null))];
    return()=>a.forEach(f=>f())},
  post:(c,id,v)=>v?setDoc(kd(c,'activities',id),{...v,endedAt:Timestamp.fromMillis(v.endedAt),createdAt:serverTimestamp()}):deleteDoc(kd(c,'activities',id)),
  // billedet ligger for sig, så listen kan hentes uden billeder
  async skriv(c,id,text,img){const b=writeBatch(fs);b.set(kd(c,'posts',id),{userId:me(),text,ratio:img?img.ratio:null,reactions:{},createdAt:serverTimestamp()});
    if(img)b.set(kd(c,'images',id),{userId:me(),data:img.data,createdAt:serverTimestamp()});await vent(b.commit(),30000)},
  async billede(c,id){const s=await vent(getDoc(kd(c,'images',id)));return s.data()?.data||''},
  async sletpost(c,id,img){const b=writeBatch(fs);b.delete(kd(c,'posts',id));if(img)b.delete(kd(c,'images',id));await vent(b.commit())},
  // beskeder forsvinder efter 30 dage. Den første, der åbner klubben, rydder op
  async ryd(c){const s=await getDocs(query(collection(fs,'clubs',c,'posts'),where('createdAt','<',Timestamp.fromMillis(Date.now()-30.1*864e5)),orderBy('createdAt'),limit(10)));
    for(const d of s.docs)await klub.sletpost(c,d.id,d.data().ratio!=null)},
  reager:(c,id,r,hvor='activities')=>updateDoc(kd(c,hvor,id),{['reactions.'+me()]:r??deleteField()}),
  medlem:(c,v)=>updateDoc(kd(c,'members',me()),v),
  navn:(c,n)=>updateDoc(kd(c),{name:n}),
  fjern:(c,u)=>vent(deleteDoc(kd(c,'members',u))),
  // arving: nyt ejer-id, hvis ejeren går. sidste: luk klubben og dens kode
  async forlad(c,{arving,sidste,kode:k}={}){if(sidste)for(const d of(await vent(getDocs(collection(fs,'clubs',c,'posts')))).docs)await klub.sletpost(c,d.id,d.data().ratio!=null);
    const b=writeBatch(fs);if(sidste){b.delete(doc(fs,'invites',k));b.delete(kd(c))}else if(arving)b.update(kd(c),{ownerId:arving});
    b.delete(kd(c,'members',me()));b.delete(ck());await vent(b.commit())},
  glem:()=>vent(deleteDoc(ck())),skjul:(c,h)=>setDoc(ck(),{clubId:c,hide:h})};
const g=new GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});
window.FB={klub,klar:auth.authStateReady(),
  bruger(){const u=auth.currentUser;return u&&{id:u.uid,gemt:!u.isAnonymous,mail:u.email||u.providerData[0]?.email||''}},
  async open(opret){await auth.authStateReady();let u=auth.currentUser;if(!u){if(!opret)return null;u=(await signInAnonymously(auth)).user}return mappe(u.uid)},
  // 'gemt': samme bruger, nu med Google. 'skiftet': en anden, tidligere gemt bruger
  async google(){const u=auth.currentUser;if(!u){await signInWithPopup(auth,g);return'skiftet'}
    try{await linkWithPopup(u,g);return'gemt'}catch(e){const c=e.code==='auth/credential-already-in-use'&&GoogleAuthProvider.credentialFromError(e);if(!c)throw e;await signInWithCredential(auth,c);return'skiftet'}},
  ud:()=>signOut(auth)};
