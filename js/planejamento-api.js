// API DE PLANOS DO CELSO (somente leitura): docs/INTEGRACAO.md e api-planos.md dele.
//   GET <BASE>/api/planos?turma=<codigo>&uc=<sigla>[&semestre=1º/2027]   Authorization: Bearer <ID token do Google>
// O token é o ID TOKEN da pessoa logada (não o access token que o login daqui usa), emitido para o mesmo Client ID deste sistema.
// A API só devolve o que a pessoa veria no site do Celso (professor/auxiliar da UC na turma, criador ou coordenação): 404 = sem plano OU sem acesso.
import { GOOGLE_CLIENT_ID } from "./firebase-config.js";

export const BASE_PLANEJAMENTO = "https://gestao-horario-escolar.vercel.app";

// o Celso ignora maiúsculas, hífens e espaços em "turma" ("DETS-I-1A-26CT-S" daqui = "DETS-I-1A-26CTS" lá)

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

// GET autenticado; token vencido → pede outro e tenta mais uma vez. Devolve { status, corpo }.
async function pedir(caminho, params) {
  for (let tentativa = 0; ; tentativa++) {
    const token = await idTokenGoogle();
    let r;
    try { r = await fetch(`${BASE_PLANEJAMENTO}${caminho}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } }); }
    catch { throw new Error("Não consegui falar com o sistema de Planejamento (rede)."); }
    const corpo = await r.json().catch(() => ({}));
    if (r.status === 401 && corpo.codigo === "token_vencido" && !tentativa) { guardado = { token: "", exp: 0 }; continue; }
    if (r.status === 401) { guardado = { token: "", exp: 0 }; throw new Error(`Planejamento recusou o login (${corpo.erro || corpo.codigo || "401"}).`); }
    return { status: r.status, corpo };
  }
}
// → { plano } ou { vazio: true, motivo } (404: sem plano OU sem acesso) ; lança Error nos demais casos
export async function buscarPlano({ turma, uc, semestre = "" }) {
  const { status, corpo } = await pedir("/api/planos", { turma, uc: String(uc).toUpperCase(), ...(semestre ? { semestre } : {}) });
  if (status === 200) return { plano: corpo };
  if (status === 404) return { vazio: true, motivo: corpo.erro || "Plano não existe ou você não tem acesso." };
  throw new Error(`Planejamento: ${corpo.erro || status}`);
}
// os planos que a pessoa vê: [{ turma, turma_id, uc, uc_nome, semestre, plano_id, papel: principal|auxiliar|coordenacao|criador, atualizado_em }]
export async function meusPlanos(semestre = "") {
  const { status, corpo } = await pedir("/api/planos/meus", semestre ? { semestre } : {});
  if (status !== 200) throw new Error(`Planejamento: ${corpo.erro || status}`);
  return corpo.itens || [];
}
