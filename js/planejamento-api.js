// API DE PLANOS DO CELSO (somente leitura): docs/INTEGRACAO.md e api-planos.md dele.
//   GET <BASE>/api/planos?turma=<codigo>&uc=<sigla>[&semestre=1º/2027]   Authorization: Bearer <ID token do Google>
// O token é o ID TOKEN da pessoa logada (não o access token que o login daqui usa), emitido para o mesmo Client ID deste sistema.
// A API só devolve o que a pessoa veria no site do Celso (professor/auxiliar da UC na turma, criador ou coordenação): 404 = sem plano OU sem acesso.
import { GOOGLE_CLIENT_ID } from "./firebase-config.js";

export const BASE_PLANEJAMENTO = "https://gestao-horario-escolar.vercel.app";

// o Celso ignora maiúsculas, hífens e espaços em "turma" ("DETS-I-1A-26CT-S" daqui = "DETS-I-1A-26CTS" lá)

const expira = jwt => { try { return JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000; } catch { return 0; } };
// guardado na ABA (sessionStorage, some ao fechar): o token vale ~1 h, então não pede login a cada clique ou recarga
const CH = "planejamento:idtoken";
let guardado = (() => { try { return JSON.parse(sessionStorage.getItem(CH)) || { token: "", exp: 0 }; } catch { return { token: "", exp: 0 }; } })();
const guardar = g => { guardado = g; try { g.token ? sessionStorage.setItem(CH, JSON.stringify(g)) : sessionStorage.removeItem(CH); } catch { /* sem armazenamento: só na memória */ } };
// ID token do Google via Google Identity Services (sem abrir popup quando a pessoa já está com a conta Google ativa; pode mostrar o "entrar com Google")
const carregarGIS = () => window.google?.accounts?.id ? Promise.resolve() : new Promise((ok, falha) => {
  const el = document.createElement("script"); el.src = "https://accounts.google.com/gsi/client"; el.async = true;
  el.onload = ok; el.onerror = () => falha(new Error("Não consegui carregar o login do Google.")); document.head.appendChild(el);
});
// Tenta o One Tap (silencioso); o Google o bloqueia por um tempo depois de ignorado/fechado (unknown_reason, suppressed…).
// Quando isso acontece, mostra um botão "Entrar com Google" de verdade, que nunca é bloqueado.
function botaoGoogle(g, ok, falha) {
  const fundo = document.createElement("div");
  fundo.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:99999";
  fundo.innerHTML = `<div style="background:#fff;color:#111;padding:22px 26px;border-radius:12px;max-width:340px;font:15px system-ui;text-align:center">
    <p style="margin:0 0 14px"><b>Confirme sua conta do Google</b><br>É para ler o plano de ensino no sistema de Planejamento.</p><div id="gbtn" style="display:flex;justify-content:center"></div>
    <p style="margin:14px 0 0"><button type="button" id="gcancel" style="font:inherit;padding:6px 12px">Cancelar</button></p></div>`;
  document.body.appendChild(fundo);
  const fechar = () => fundo.remove();
  g.renderButton(fundo.querySelector("#gbtn"), { theme: "outline", size: "large", text: "continue_with", locale: "pt-BR" });
  fundo.querySelector("#gcancel").onclick = () => { fechar(); falha(new Error("Login cancelado.")); };
  return fechar;
}
export async function idTokenGoogle() {
  if (guardado.token && guardado.exp - Date.now() > 120_000) return guardado.token;
  await carregarGIS();
  return new Promise((ok, falha) => {
    const g = window.google?.accounts?.id;
    if (!g || !GOOGLE_CLIENT_ID) return falha(new Error("Login do Google indisponível neste navegador."));
    let fechar = () => {}, feito = false;
    g.initialize({ client_id: GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: false,
      callback: r => { if (feito) return; feito = true; fechar(); if (!r.credential) return falha(new Error("O Google não devolveu o token.")); guardar({ token: r.credential, exp: expira(r.credential) }); ok(r.credential); } });
    g.prompt(n => { if (!feito && (n.isNotDisplayed() || n.isSkippedMoment() || n.isDismissedMoment?.() && n.getDismissedReason?.() !== "credential_returned")) { if (!document.getElementById("gbtn")) fechar = botaoGoogle(g, ok, falha); } });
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
    if (r.status === 401 && ["token_vencido", "token_invalido"].includes(corpo.codigo) && !tentativa) { guardar({ token: "", exp: 0 }); continue; }
    if (r.status === 401) { guardar({ token: "", exp: 0 }); throw new Error(`Planejamento recusou o login (${corpo.erro || corpo.codigo || "401"}).`); }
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
