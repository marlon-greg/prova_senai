// API DE PLANOS DO CELSO (somente leitura): docs/INTEGRACAO.md e api-planos.md dele.
//   GET <BASE>/api/planos?turma=<codigo>&uc=<sigla>[&semestre=1º/2027]   Authorization: Bearer <ID token do Google>
// O token é o ID TOKEN da pessoa logada (não o access token que o login daqui usa), emitido para o mesmo Client ID deste sistema.
// A API só devolve o que a pessoa veria no site do Celso (professor/auxiliar da UC na turma, criador ou coordenação): 404 = sem plano OU sem acesso.
import { GOOGLE_CLIENT_ID } from "./firebase-config.js";

export const BASE_PLANEJAMENTO = "https://gestao-horario-escolar.vercel.app";

// código da turma pode diferir só no hífen ("DETS-I-1A-26CT-S" daqui × "DETS-I-1B-27CTS" no Celso): tenta as duas escritas
export const variantesTurma = c => { const x = String(c || "").trim(); return [...new Set([x, x.replace(/-([A-Za-z])$/, "$1"), x.replace(/-/g, "")])]; };

const expira = jwt => { try { return JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000; } catch { return 0; } };
let guardado = { token: "", exp: 0 };
// ID token do Google via Google Identity Services (sem abrir popup quando a pessoa já está com a conta Google ativa; pode mostrar o "entrar com Google")
export function idTokenGoogle() {
  if (guardado.token && guardado.exp - Date.now() > 120_000) return Promise.resolve(guardado.token);
  return new Promise((ok, falha) => {
    const g = window.google?.accounts?.id;
    if (!g || !GOOGLE_CLIENT_ID) return falha(new Error("Login do Google indisponível neste navegador."));
    g.initialize({ client_id: GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: false,
      callback: r => { if (!r.credential) return falha(new Error("O Google não devolveu o token.")); guardado = { token: r.credential, exp: expira(r.credential) }; ok(r.credential); } });
    g.prompt(n => { if (n.isNotDisplayed() || n.isSkippedMoment()) falha(new Error(`O Google não liberou o token (${n.getNotDisplayedReason?.() || n.getSkippedReason?.() || "ignorado"}). Tente de novo ou entre de novo no sistema.`)); });
  });
}

// → { plano } ou { vazio: true, motivo } (404: sem plano ou sem acesso) ; lança Error nos demais casos
export async function buscarPlano({ turma, uc, semestre = "" }) {
  const token = await idTokenGoogle();
  let ultimo = null;
  for (const t of variantesTurma(turma)) {
    const q = new URLSearchParams({ turma: t, uc: String(uc).toUpperCase(), ...(semestre ? { semestre } : {}) });
    let r;
    try { r = await fetch(`${BASE_PLANEJAMENTO}/api/planos?${q}`, { headers: { Authorization: `Bearer ${token}` } }); }
    catch { throw new Error("Não consegui falar com o sistema de Planejamento (rede ou CORS: o Celso precisa liberar este endereço)."); }
    if (r.ok) return { plano: await r.json() };
    const msg = (await r.json().catch(() => ({}))).erro || `HTTP ${r.status}`;
    if (r.status === 404) { ultimo = msg; continue; }
    if (r.status === 401) { guardado = { token: "", exp: 0 }; throw new Error(`Planejamento recusou o login (${msg}). O Celso precisa liberar o Client ID deste sistema.`); }
    throw new Error(`Planejamento: ${msg}`);
  }
  return { vazio: true, motivo: ultimo || "Plano não existe ou você não tem acesso." };
}
