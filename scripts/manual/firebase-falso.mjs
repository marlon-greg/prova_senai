// Firebase FALSO para o modo demo (manual/prints/vídeos): o Playwright serve estes módulos no lugar dos do Google.
// Firestore em memória com dados fictícios (dados-demo.mjs); login fictício. Nada sai do navegador.
export const MODULOS = {
"firebase-app": `export const initializeApp = c => ({ c });`,
"firebase-auth": `
const U = { email: "professora.demo@docente.senai.br", displayName: "Professora Demo", uid: "demo", photoURL: null, getIdToken: async () => "demo" };
export const getAuth = () => ({ currentUser: U });
export class GoogleAuthProvider { setCustomParameters() {} static credential() { return {}; } }
export const signInWithPopup = async () => ({ user: U }), signInWithCredential = async () => ({ user: U }), signOut = async () => {}, connectAuthEmulator = () => {};
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(U), 30); return () => {}; };`,
"firebase-firestore": `
const D = window.__DADOS_DEMO__ || {};
const mem = new Map(Object.entries(D));   // "colecao/id" -> objeto
let seq = 1;
export class Timestamp { constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = 0; } toDate() { return new Date(this.ms); } toMillis() { return this.ms; }
  static now() { return new Timestamp(Date.now()); } static fromDate(d) { return new Timestamp(+d); } static fromMillis(m) { return new Timestamp(m); } }
export class Bytes { static fromUint8Array(a) { return a; } }
export class FieldPath { constructor(...p) { this.p = p; } static documentId() { return "__id__"; } }
const rev = o => { if (o && typeof o === "object") { if (o.__ts) return new Timestamp(o.__ts); if (Array.isArray(o)) return o.map(rev); const r = {}; for (const k in o) r[k] = rev(o[k]); return r; } return o; };
const clone = o => rev(JSON.parse(JSON.stringify(o, (k, v) => v instanceof Timestamp ? { __ts: v.ms } : v)));
const seg = a => a.flatMap(x => typeof x === "string" ? x.split("/") : []).filter(Boolean);
export const getFirestore = () => ({ __db: 1 }), connectFirestoreEmulator = () => {};
export const collection = (b, ...p) => ({ __col: 1, path: seg([...(b?.__col || b?.__doc ? [b.path] : []), ...p]).join("/"), cs: [] });
export const doc = (b, ...p) => { let path = seg(p); if (b?.__col) path = p.length ? [...seg([b.path]), ...path] : [...seg([b.path]), "auto" + (seq++)]; else if (b?.__doc) path = [...seg([b.path]), ...path]; const j = path.join("/"); return { __doc: 1, path: j, id: path[path.length - 1], parent: { path: path.slice(0, -1).join("/") } }; };
const snapDoc = (path) => { const v = mem.get(path), id = path.split("/").pop(); return { id, ref: { __doc: 1, path, id }, exists: () => v !== undefined, data: () => v === undefined ? undefined : clone(v), get: k => clone(v)?.[k] }; };
export const serverTimestamp = () => Timestamp.now(), increment = n => ({ __inc: n }), deleteField = () => ({ __del: 1 }), arrayUnion = (...x) => ({ __au: x }), arrayRemove = (...x) => ({ __ar: x });
export const where = (f, op, v) => ({ k: "w", f, op, v }), orderBy = (f, d) => ({ k: "o", f, d }), query = (c, ...cs) => ({ ...c, cs: [...(c.cs || []), ...cs] });
const get = (o, f) => f === "__id__" ? o.__id : String(f).split(".").reduce((a, k) => a?.[k], o);
const cmp = (a, b) => (a?.toMillis ? a.ms : a) < (b?.toMillis ? b.ms : b) ? -1 : (a?.toMillis ? a.ms : a) > (b?.toMillis ? b.ms : b) ? 1 : 0;
const ok = (o, { f, op, v }) => { const x = get(o, f); return op === "==" ? x === v : op === "!=" ? x !== v : op === "in" ? v.includes(x) : op === "array-contains" ? Array.isArray(x) && x.includes(v) : op === "array-contains-any" ? Array.isArray(x) && x.some(y => v.includes(y)) : op === ">=" ? x != null && cmp(x, v) >= 0 : op === ">" ? x != null && cmp(x, v) > 0 : op === "<=" ? x != null && cmp(x, v) <= 0 : op === "<" ? x != null && cmp(x, v) < 0 : true; };
const listar = q => { const pre = q.path + "/"; let ids = [...mem.keys()].filter(k => k.startsWith(pre) && !k.slice(pre.length).includes("/"));
  let r = ids.map(k => ({ k, o: { ...mem.get(k), __id: k.slice(pre.length) } })); for (const c of q.cs || []) if (c.k === "w") r = r.filter(x => ok(x.o, c));
  for (const c of (q.cs || []).filter(c => c.k === "o")) r.sort((a, b) => (c.d === "desc" ? -1 : 1) * cmp(get(a.o, c.f), get(b.o, c.f))); return r.map(x => snapDoc(x.k)); };
const qs = docs => ({ docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f), docChanges: () => [] });
export const getDocs = async q => qs(listar(q)), getDoc = async r => snapDoc(r.path), getDocFromServer = getDoc;
const aplicar = (v, d) => { const r = { ...(v || {}) }; for (const [k, x] of Object.entries(d)) { if (x?.__del) delete r[k]; else if (x?.__inc) r[k] = (r[k] || 0) + x.__inc; else if (x?.__au) r[k] = [...new Set([...(r[k] || []), ...x.__au])]; else if (x?.__ar) r[k] = (r[k] || []).filter(y => !x.__ar.includes(y)); else r[k] = x; } return r; };
export const setDoc = async (r, d, o) => { mem.set(r.path, clone(o?.merge ? aplicar(mem.get(r.path), d) : aplicar({}, d))); window.__mudou?.(); };
export const updateDoc = async (r, d) => { if (!mem.has(r.path)) throw new Error("not-found"); mem.set(r.path, clone(aplicar(mem.get(r.path), d))); window.__mudou?.(); };
export const addDoc = async (c, d) => { const r = doc(c); await setDoc(r, d); return r; };
export const deleteDoc = async r => { mem.delete(r.path); };
export const writeBatch = () => { const f = []; const b = { set: (r, d, o) => (f.push(() => setDoc(r, d, o)), b), update: (r, d) => (f.push(() => updateDoc(r, d)), b), delete: r => (f.push(() => deleteDoc(r)), b), commit: async () => { for (const x of f) await x(); } }; return b; };
export const runTransaction = async (db, fn) => fn({ get: getDoc, set: (r, d, o) => setDoc(r, d, o), update: (r, d) => updateDoc(r, d), delete: r => deleteDoc(r) });
export const onSnapshot = (q, cb) => { setTimeout(() => cb(q.__doc ? snapDoc(q.path) : qs(listar(q))), 0); return () => {}; };`
};
