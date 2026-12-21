// TUTORIAL GUIADO do painel. O botão "Tutorial" abre "O que você quer aprender a fazer?" com lições por tarefa (js/tutorial-roteiros.js).
// A lição roda passo a passo: muda de tela sozinha (rota), clica para abrir o que precisa (clicar), espera o elemento aparecer e o destaca
// com um balão (Voltar / Próximo / Sair / Escolher outra lição). Passo cujo elemento não aparece é pulado.
import { TELAS, LICOES, LICOES_TELAS } from "./tutorial-roteiros.js";
const CSS = `.tut-luz{position:fixed;z-index:99991;border-radius:8px;box-shadow:0 0 0 9999px rgba(20,33,61,.62);pointer-events:none;transition:all .25s}
.tut-balao,.tut-menu{position:fixed;z-index:99992;background:#fff;color:#14213d;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.35);font:15px/1.45 Inter,system-ui,sans-serif}
.tut-balao{max-width:380px;padding:16px 18px}.tut-balao h3{margin:0 0 6px;font-size:17px}.tut-balao p{margin:0 0 12px}.tut-bt{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tut-bt .tut-n{margin-right:auto;font-size:13px;color:#5b6477}
.tut-bt button,.tut-menu button.tut-x{font:inherit;font-size:14px;padding:6px 11px;border-radius:8px;border:1px solid #14213d;background:#14213d;color:#fff;cursor:pointer}.tut-bt button.leve,.tut-menu button.tut-x{background:#fff;color:#14213d}
.tut-fundo-m{position:fixed;inset:0;background:rgba(20,33,61,.62);z-index:99989}
.tut-menu{left:50%;top:50%;transform:translate(-50%,-50%);width:min(640px,94vw);max-height:86vh;overflow:auto;padding:20px 22px}.tut-menu h2{margin:0 0 4px;font-size:20px}.tut-menu h4{margin:16px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:#5b6477}
.tut-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px}.tut-lista button{font:inherit;text-align:left;padding:9px 12px;border:1px solid #d5d9e2;border-radius:8px;background:#fff;color:#14213d;cursor:pointer}.tut-lista button:hover,.tut-lista button:focus-visible{border-color:#14213d;background:#eef1f7}`;
const esperar = ms => new Promise(r => setTimeout(r, ms));
const visivel = el => !!el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
function achar(p) {   // alvo por seletor (+ alvoTexto: o botão que tem esse texto)
  const els = [...document.querySelectorAll(p.alvo || "")].filter(visivel);
  return (p.alvoTexto ? els.filter(e => (e.textContent || "").trim().includes(p.alvoTexto)) : els)[0] || null;
}
async function aparecer(p, ms = 3000) { for (let t = 0; t < ms; t += 100) { const e = achar(p); if (e) return e; await esperar(100); } return null; }
let aberto = null;   // { sair }

export function iniciarTutorial(abaAtual) {
  if (aberto) aberto.sair();
  if (!document.getElementById("tutCss")) { const s = document.createElement("style"); s.id = "tutCss"; s.textContent = CSS; document.head.appendChild(s); }
  menu(abaAtual);
}

function menu(abaAtual) {
  const fundo = document.createElement("div"); fundo.className = "tut-fundo-m";
  const m = document.createElement("div"); m.className = "tut-menu"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "O que você quer aprender a fazer?");
  const lista = ls => `<div class="tut-lista">${ls.map(l => `<button type="button" data-l="${l.id}">${l.titulo}</button>`).join("")}</div>`;
  // primeiro as lições da tela aberta ("Nesta tela"), depois as outras tarefas e, por fim, conhecer cada tela
  const daTela = l => l.passos.some(p => p.rota === abaAtual), nestas = [...LICOES.filter(daTela), ...LICOES_TELAS.filter(l => l.id === "tela-" + abaAtual)], restoT = LICOES.filter(l => !daTela(l));
  m.innerHTML = `<h2>O que você quer aprender a fazer?</h2><p style="margin:0">Escolha uma tarefa. O tutorial leva você de tela em tela, mostrando cada clique.</p>
    ${nestas.length ? `<h4>Nesta tela: ${TELAS[abaAtual]?.titulo || ""}</h4>${lista(nestas)}` : ""}<h4>${nestas.length ? "Outras tarefas" : "Tarefas"}</h4>${lista(restoT)}<h4>Conhecer cada tela</h4>${lista(LICOES_TELAS)}<p style="margin:14px 0 0;text-align:right"><button type="button" class="tut-x" data-sair>Fechar</button></p>`;
  document.body.append(fundo, m);
  const sair = () => { fundo.remove(); m.remove(); document.removeEventListener("keydown", tecla); aberto = null; };
  const tecla = e => { if (e.key === "Escape") sair(); };
  document.addEventListener("keydown", tecla); fundo.onclick = sair; m.querySelector("[data-sair]").onclick = sair;
  m.onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; const l = [...LICOES, ...LICOES_TELAS].find(x => x.id === b.dataset.l); sair(); licao(l, abaAtual); };
  aberto = { sair }; m.querySelector("button[data-l]").focus();
}

function licao(l, abaAtual) {
  const luz = document.createElement("div"); luz.className = "tut-luz";
  const bal = document.createElement("div"); bal.className = "tut-balao"; bal.setAttribute("role", "dialog"); bal.setAttribute("aria-live", "polite");
  document.body.append(luz, bal);
  const passos = l.passos.map(p => ({ ...p }));
  let i = 0, vez = 0, atual = null;
  const sair = () => { vez++; luz.remove(); bal.remove(); document.removeEventListener("keydown", tecla); removeEventListener("resize", reposicionar); aberto = null; };
  const outra = () => { sair(); iniciarTutorial(abaAtual); };
  aberto = { sair };
  const tecla = e => { if (e.key === "Escape") sair(); else if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1); };
  const ir = d => { const n = i + d; if (n < 0) return; if (n >= passos.length) return sair(); i = n; mostrar(d); };
  const fecharPaineis = async () => { const b = [...document.querySelectorAll("[data-fechar]")].filter(visivel).pop(); if (b) { b.click(); await esperar(350); } };
  async function mostrar(dir = 1) {
    const eu = ++vez, p = passos[i];
    bal.style.visibility = "hidden";
    if (p.fechar) await fecharPaineis();
    if (p.rota) { const b = document.querySelector(`.menu-lateral [data-aba="${p.rota}"]`); if (b && !b.classList.contains("ativa")) { b.click(); await esperar(700); } }
    if (p.clicar) { const c = [...document.querySelectorAll(p.clicar)].filter(visivel)[0]; if (c) { c.click(); await esperar(900); } }
    if (eu !== vez) return;
    const el = p.alvo ? await aparecer(p) : null;
    if (eu !== vez) return;
    if (p.alvo && !el) { passos.splice(i, 1); if (dir < 0 && i > 0) i--; if (i >= passos.length) return sair(); return mostrar(dir); }   // não existe aqui: pula
    atual = el; el?.scrollIntoView({ block: "center", behavior: "instant" });
    bal.innerHTML = `<h3>${p.t}</h3><p>${p.h}</p><div class="tut-bt"><span class="tut-n">${l.titulo} · ${i + 1} de ${passos.length}</span>
      <button type="button" class="leve" data-outra>Escolher outra lição</button><button type="button" class="leve" data-sair>Sair</button>${i ? `<button type="button" class="leve" data-volta>Voltar</button>` : ""}<button type="button" data-prox>${i === passos.length - 1 ? "Terminar" : "Próximo"}</button></div>`;
    bal.querySelector("[data-sair]").onclick = sair; bal.querySelector("[data-outra]").onclick = outra; bal.querySelector("[data-prox]").onclick = () => ir(1);
    const v = bal.querySelector("[data-volta]"); if (v) v.onclick = () => ir(-1);
    reposicionar(); bal.style.visibility = "visible"; bal.querySelector("[data-prox]").focus({ preventScroll: true });
  }
  function reposicionar() {
    const rr = atual && visivel(atual) ? atual.getBoundingClientRect() : null, bw = bal.offsetWidth, bh = bal.offsetHeight;
    if (rr) Object.assign(luz.style, { display: "block", left: rr.left - 6 + "px", top: rr.top - 6 + "px", width: rr.width + 12 + "px", height: rr.height + 12 + "px" });
    else Object.assign(luz.style, { display: "block", left: "50%", top: "40%", width: "0", height: "0" });
    let x = rr ? rr.left : (innerWidth - bw) / 2, y = rr ? rr.bottom + 14 : (innerHeight - bh) / 3;
    if (rr && y + bh > innerHeight - 8) y = Math.max(8, rr.top - bh - 14);
    if (rr && rr.width > innerWidth * .6 && rr.height > innerHeight * .5) y = innerHeight - bh - 16;
    bal.style.left = Math.min(Math.max(8, x), innerWidth - bw - 8) + "px"; bal.style.top = Math.max(8, y) + "px";
  }
  document.addEventListener("keydown", tecla); addEventListener("resize", reposicionar);
  mostrar();
}
