// TUTORIAL GUIADO do painel: destaca um elemento, mostra um balão apontando e leva o professor passo a passo (Próximo / Voltar / Sair).
// Um roteiro por tela (aba). Cada passo: { alvo: seletor CSS (ou vazio = balão no centro), t: título, h: texto simples }.
const ROTEIROS = {
  turmas: [
    { t: "Turmas", h: "Aqui ficam as turmas e os alunos de cada uma. As turmas vêm do Planejamento: você não precisa criar nenhuma." },
    { alvo: "#btnNovaTurma", t: "Atualizar do Planejamento", h: "Clique aqui para trazer as suas turmas do Planejamento. Pode clicar de novo sempre que mudar alguma coisa lá." },
    { alvo: "#ftBusca", t: "Pesquisar", h: "Digite o nome da turma, de um aluno ou o e-mail. Se achar o aluno, a turma abre sozinha." },
    { alvo: "#listaTurmas", t: "Suas turmas", h: "Cada turma é um bloco. Clique para abrir e ver os alunos. Em “Editar” você cola a lista de alunos (nome completo, um por linha) e marca os dias de aula." }
  ],
  provas: [
    { t: "Somativas", h: "Aqui você cria as provas, libera para a turma e acompanha." },
    { alvo: "#btnNovaProva", t: "Criar nova somativa", h: "Clique para criar uma prova: escolha a turma, a matéria, o banco de questões e a data." },
    { alvo: "#fpBusca", t: "Pesquisar", h: "Ache uma prova pelo nome, pela turma ou pelo banco." }
  ],
  _geral: [
    { alvo: ".menu-lateral", t: "Menu", h: "Cada item do menu é uma tela: provas, bancos de questões, turmas, resultados, notas…" },
    { alvo: "#btnAjuda", t: "Ajuda", h: "O botão de ajuda explica a tela em que você está. O botão “Tutorial”, ao lado, mostra o passo a passo apontando para a tela." }
  ]
};
const CSS = `.tut-fundo{position:fixed;inset:0;z-index:99990}.tut-luz{position:fixed;z-index:99991;border-radius:8px;box-shadow:0 0 0 9999px rgba(20,33,61,.62);pointer-events:none;transition:all .25s}
.tut-balao{position:fixed;z-index:99992;max-width:340px;background:#fff;color:#14213d;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.35);font:15px/1.45 Inter,system-ui,sans-serif}
.tut-balao h3{margin:0 0 6px;font-size:17px}.tut-balao p{margin:0 0 12px}.tut-bt{display:flex;gap:8px;align-items:center}.tut-bt .tut-n{margin-right:auto;font-size:13px;color:#5b6477}
.tut-bt button{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #14213d;background:#14213d;color:#fff;cursor:pointer}.tut-bt button.leve{background:#fff;color:#14213d}`;

export function iniciarTutorial(aba) {
  if (document.querySelector(".tut-fundo")) return;
  const passos = [...(ROTEIROS[aba] || []), ...(aba === "turmas" || aba === "provas" ? [] : []), ...ROTEIROS._geral];
  if (!document.getElementById("tutCss")) { const s = document.createElement("style"); s.id = "tutCss"; s.textContent = CSS; document.head.appendChild(s); }
  const fundo = document.createElement("div"); fundo.className = "tut-fundo";
  const luz = document.createElement("div"); luz.className = "tut-luz";
  const bal = document.createElement("div"); bal.className = "tut-balao"; bal.setAttribute("role", "dialog"); bal.setAttribute("aria-live", "polite");
  document.body.append(fundo, luz, bal);
  let i = 0;
  const sair = () => { fundo.remove(); luz.remove(); bal.remove(); document.removeEventListener("keydown", tecla); removeEventListener("resize", mostrar); };
  const tecla = e => { if (e.key === "Escape") sair(); else if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1); };
  const ir = d => { const n = i + d; if (n < 0) return; if (n >= passos.length) return sair(); i = n; mostrar(); };
  function mostrar() {
    const p = passos[i], el = p.alvo && document.querySelector(p.alvo), r = el?.offsetParent !== null && el?.getBoundingClientRect();
    if (p.alvo && !r) { passos.splice(i, 1); return i < passos.length ? mostrar() : sair(); }   // elemento não está na tela (ex.: sem permissão): pula
    el?.scrollIntoView({ block: "center", behavior: "instant" });
    const rr = el ? el.getBoundingClientRect() : null;
    if (rr) Object.assign(luz.style, { display: "block", left: rr.left - 6 + "px", top: rr.top - 6 + "px", width: rr.width + 12 + "px", height: rr.height + 12 + "px" });
    else Object.assign(luz.style, { display: "block", left: "50%", top: "40%", width: "0", height: "0" });
    bal.innerHTML = `<h3>${p.t}</h3><p>${p.h}</p><div class="tut-bt"><span class="tut-n">${i + 1} de ${passos.length}</span>
      <button type="button" class="leve" data-sair>Sair</button>${i ? `<button type="button" class="leve" data-volta>Voltar</button>` : ""}<button type="button" data-prox>${i === passos.length - 1 ? "Terminar" : "Próximo"}</button></div>`;
    bal.querySelector("[data-sair]").onclick = sair; bal.querySelector("[data-prox]").onclick = () => ir(1); const v = bal.querySelector("[data-volta]"); if (v) v.onclick = () => ir(-1);
    const bw = bal.offsetWidth, bh = bal.offsetHeight;   // balão abaixo do elemento; sem espaço, acima; sem elemento, no centro
    let x = rr ? rr.left : (innerWidth - bw) / 2, y = rr ? rr.bottom + 14 : (innerHeight - bh) / 3;
    if (rr && y + bh > innerHeight - 8) y = Math.max(8, rr.top - bh - 14);
    if (rr && rr.width > innerWidth * .6 && rr.height > innerHeight * .5) { y = innerHeight - bh - 16; }
    bal.style.left = Math.min(Math.max(8, x), innerWidth - bw - 8) + "px"; bal.style.top = Math.max(8, y) + "px";
    bal.querySelector("[data-prox]").focus();
  }
  fundo.onclick = sair; document.addEventListener("keydown", tecla); addEventListener("resize", mostrar);
  mostrar();
}
