// Firebase simulado em memória (só para as capturas)
exports.app="export const initializeApp=()=>({});";
exports.auth=`export const getAuth=()=>({currentUser:window.__email?{email:window.__email,uid:'u1'}:null});export class GoogleAuthProvider{setCustomParameters(){}};
export const signInWithPopup=async()=>{},signInWithCredential=async()=>{},signOut=async()=>{},connectAuthEmulator=()=>{};
export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(window.__email?{email:window.__email,uid:'u1',displayName:window.__email.startsWith('ana')?'Ana Lima':'Prof. Marlon',getIdToken:async()=>'x'}:null),30);return ()=>{}};`;
exports.fs=`const S=window.__store||(window.__store=new Map());let n=0;
const copia=v=>v===undefined?v:JSON.parse(JSON.stringify(v));
export const getFirestore=()=>({}),connectFirestoreEmulator=()=>{};
export const collection=(a,...p)=>({path:[a&&a.path,...p].filter(Boolean).join('/')});
export const doc=(a,...p)=>{const path=[a&&a.path,...p].filter(Boolean).join('/')||('auto/'+(++n));return {path,id:path.split('/').pop()}};
export const serverTimestamp=()=>null;export class Timestamp{static now(){return new Timestamp()}static fromDate(){return new Timestamp()}toDate(){return new Date()}toMillis(){return Date.now()}}
export const where=(f,op,v)=>({f,op,v});export const query=(c,...w)=>({...c,w:w.filter(x=>x&&x.f)});
const snap=(k,v)=>({id:k.split('/').pop(),exists:()=>v!==undefined,data:()=>copia(v),ref:{path:k,id:k.split('/').pop()}});
export const getDocs=async c=>{let d=[...S.entries()].filter(([k])=>k.startsWith(c.path+'/')&&!k.slice(c.path.length+1).includes('/')).map(([k,v])=>snap(k,v));
 (c.w||[]).forEach(w=>{d=d.filter(x=>{const v=x.data()[w.f];return w.op==='=='?v===w.v:w.op==='in'?w.v.includes(v):Array.isArray(v)&&v.includes(w.v)})});
 return {docs:d,size:d.length,empty:!d.length,forEach:f=>d.forEach(f)}};
export const getDoc=async r=>snap(r.path,S.get(r.path));
export const setDoc=async(r,v,o)=>{S.set(r.path,copia(o&&o.merge?{...S.get(r.path),...v}:v))};
export const updateDoc=async(r,v)=>{S.set(r.path,copia({...S.get(r.path),...v}))};
export const addDoc=async(c,v)=>{const r=doc(c,'id'+(++n));await setDoc(r,v);return r};
export const deleteDoc=async r=>{S.delete(r.path)};export const writeBatch=()=>({set(){},update(){},delete(){},commit:async()=>{}});`;
exports.fs+=`
export class Bytes{static fromUint8Array(){return new Bytes()}toUint8Array(){return new Uint8Array()}}
export const orderBy=()=>({}),limit=()=>({}),startAfter=()=>({}),documentId=()=>'__name__',deleteField=()=>null,increment=v=>v,arrayUnion=(...v)=>v,arrayRemove=()=>[];
export const onSnapshot=(r,cb)=>{setTimeout(async()=>cb(r.id!==undefined&&!r.w&&r.path.split('/').length%2===0?await getDoc(r):await getDocs(r)),10);return ()=>{}};
export const getCountFromServer=async c=>{const s=await getDocs(c);return {data:()=>({count:s.size})}};
export const collectionGroup=(a,n)=>({path:n}),runTransaction=async(d,f)=>f({get:getDoc,set:setDoc,update:updateDoc,delete:deleteDoc});`;
exports.fs+=`
export class FieldPath{};export const getDocFromServer=getDoc;`;
exports.auth=exports.auth.replace("getIdToken:async()=>'x'","getIdToken:async()=>'x',getIdTokenResult:async()=>({claims:{}})");
