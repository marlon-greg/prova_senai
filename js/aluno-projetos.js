// 🚀 Aba Projetos do aluno: responder a daily da equipe e ver como será avaliado (e a nota, quando o professor liberar).
// Lê só o projeto em que o aluno é integrante (regras do Firestore: emails / nomesChave) e as próprias respostas.
import { db, esc, toast, traduzirErro, chaveNome } from "./common.js";
import { drawer, vazio } from "./ui.js";
import { collection, doc, getDocs, setDoc, addDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { GRAV, partes, parteDe, areasOn, meuLugar, critsDe, notaCrit, avaliada, notaFinal, idDaily, dataBr, hojeISO, textoDias, um, SEMANA } from "./projetos-calculo.js";

const DIFS = ["Nenhuma", "No código", "Não entendi a tarefa", "Esperando colega", "Equipamento"];
const nomeDe = eu => eu.nomeConta || eu.nome || "";
let projetos = null, estado = {};   // estado[id] = { sub, parte, resp, av }

// projetos em que a pessoa está (pelo e-mail e, se ainda não vinculou, pelo nome da conta)
export async function projetosDoAluno(email, nome) {
  const lista = new Map(), ch = chaveNome(nome || "");
  const qs = [getDocs(query(collection(db, "projetos"), where("emails", "array-contains", String(email).toLowerCase())))];
  if (ch) qs.push(getDocs(query(collection(db, "projetos"), where("nomesChave", "array-contains", ch))));
  for (const r of await Promise.allSettled(qs)) if (r.status === "fulfilled") r.value.forEach(d => lista.set(d.id, { id: d.id, ...d.data() }));
  projetos = [...lista.values()].filter(p => meuLugar(p, email, nome)).sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""));
  return projetos;
}

export async function desenharProjetosAluno(box, eu) {
  if (!box || !eu?.email) return;
  box.innerHTML = `<p class="pequeno">Carregando…</p>`;
  try { await projetosDoAluno(eu.email, nomeDe(eu)); } catch (e) { box.innerHTML = `<p class="pequeno">Não consegui carregar os projetos agora.</p>`; return; }
  if (!projetos.length) { box.innerHTML = `<h2>🚀 Projetos</h2><p class="pequeno">Você ainda não está em nenhum projeto.</p>`; return; }
  box.innerHTML = `<h2>🚀 Projetos</h2><div id="pjAlunoLista"></div>`;
  for (const p of projetos) await carregarUm(p, eu);
  desenharLista(box.querySelector("#pjAlunoLista"), eu);
}
async function carregarUm(p, eu) {
  const e = estado[p.id] ||= { sub: "daily", parte: "" };
  const [rs, av] = await Promise.all([
    getDocs(query(collection(db, "projetos", p.id, "dailies"), where("email", "==", String(eu.email).toLowerCase()))).catch(() => ({ docs: [] })),
    p.mostraNota ? getDocs(collection(db, "projetos", p.id, "avaliacoes")).catch(() => ({ docs: [] })) : Promise.resolve({ docs: [] })]);
  const ks = [String(eu.email).toLowerCase(), chaveNome(nomeDe(eu))].filter(Boolean);
  const ps = await Promise.allSettled(ks.map(k => getDocs(query(collection(db, "projetos", p.id, "pareceres"), where("destinos", "array-contains", k)))));
  const pm = new Map(); ps.forEach(r => r.status === "fulfilled" && r.value.docs.forEach(d => pm.set(d.id, { id: d.id, ...d.data() }))); e.pareceres = [...pm.values()].sort((x, y) => y.data.localeCompare(x.data));
  e.resp = rs.docs.map(d => ({ id: d.id, ...d.data() })); e.av = {}; av.docs.forEach(d => { e.av[d.id] = d.data(); });
}
function desenharLista(el, eu) {
  el.innerHTML = projetos.map(p => { const { equipe, membro } = meuLugar(p, eu.email, nomeDe(eu)), e = estado[p.id];
    return `<section class="pj-aluno" data-p="${p.id}"><div class="linha entre"><div><h3 style="margin:0">${esc(p.nome)}</h3><span class="pequeno">Equipe ${equipe.n} · ${esc(equipe.nome)} · ${equipe.membros.map(m => esc((m.nome || m.email).split(" ")[0])).join(", ")}</span></div>
      ${equipe.repo ? `<a class="botao-link" href="https://${esc(equipe.repo.replace(/^https?:\/\//, ""))}" target="_blank" rel="noopener">Abrir GitHub ↗</a>` : ""}</div>
      <div class="abas" style="margin-top:12px"><button type="button" class="${e.sub === "daily" ? "ativa" : ""}" data-sub="daily">Daily</button><button type="button" class="${e.sub === "notas" ? "ativa" : ""}" data-sub="notas">${p.mostraNota ? "Notas" : "Critérios"}</button></div>
      <div class="pj-corpo">${e.sub === "daily" ? htmlDaily(p, equipe, membro) : htmlNotas(p, equipe, membro, e)}</div>
      ${e.pareceres?.length ? `<h4 style="margin:16px 0 4px">Pareceres do professor</h4>${e.pareceres.map(x => `<div class="pj-resp"><b>${esc(x.de)}</b><span class="pequeno">${dataBr(x.data)} · ${esc(x.paraNome || "equipe toda")}</span><p>${esc(x.texto)}</p></div>`).join("")}` : ""}
      <p style="margin-top:12px"><button type="button" class="discreto" data-relato="${p.id}">🔒 Relato privado ao professor</button></p></section>`; }).join("");
  el.querySelectorAll(".pj-aluno").forEach(s => {
    const p = projetos.find(x => x.id === s.dataset.p), e = estado[p.id], { equipe, membro } = meuLugar(p, eu.email, nomeDe(eu));
    s.querySelectorAll("[data-sub]").forEach(b => b.onclick = () => { e.sub = b.dataset.sub; desenharLista(el, eu); });
    s.querySelectorAll("[data-responder]").forEach(b => b.onclick = () => responder(p, equipe, membro, b.dataset.responder, eu, () => desenharLista(el, eu)));
    s.querySelector("[data-relato]").onclick = () => relatar(p, equipe, membro, eu);
    s.querySelectorAll("[data-parte]").forEach(b => b.onclick = () => { e.parte = b.dataset.parte; desenharLista(el, eu); });
  });
}
function htmlDaily(p, equipe, membro) {
  const e = estado[p.id], hoje = hojeISO(), datas = (p.dailies || []).filter(d => d.equipes.includes(equipe.n) && d.data <= hoje).sort((a, b) => b.data.localeCompare(a.data));
  if (!datas.length) return `<p class="pequeno">Ainda não há daily marcada (${esc(textoDias(p))}).</p>`;
  const primeira = datas.find(d => !e.resp.some(x => x.id === idDaily(d.data, membro.k) || x.data === d.data))?.data;
  return `<div class="pj-tabela">${datas.map(d => { const r = e.resp.find(x => x.id === idDaily(d.data, membro.k) || x.data === d.data);
    return `<div class="pj-linha pj-linha-aluno"><b>${dataBr(d.data)}/${d.data.slice(0, 4)}</b><span class="pequeno">${SEMANA[new Date(d.data + "T00:00:00Z").getUTCDay()]}</span>
      <span class="linha">${r ? '<span class="chip ok">Respondida</span>' : '<span class="chip aviso">Pendente</span>'}<button type="button" class="${d.data === primeira ? "primario" : "leve"}" data-responder="${d.data}">${r ? "Editar" : "Responder"}</button></span></div>`; }).join("")}</div>`;
}
function responder(p, equipe, membro, data, eu, depois) {
  const e = estado[p.id], antes = e.resp.find(x => x.data === data) || {};
  drawer({ titulo: `Daily de ${dataBr(data)}/${data.slice(0, 4)}`, corpoHTML: `<div class="pj">
    <label>O que você fez e vai fazer?<textarea id="dyTexto" rows="4" placeholder="Em poucas palavras">${esc(antes.texto || "")}</textarea></label>
    <h3>Alguma dificuldade?</h3><div class="chips" id="dyDif">${DIFS.map(d => `<button type="button" class="chip pj-dia${(antes.dif || "Nenhuma") === d ? " on" : ""}" data-dif="${esc(d)}">${esc(d)}</button>`).join("")}</div>
    <label style="display:block;margin-top:14px">Alguém te ajudou?<select id="dyAjuda"><option value="">Ninguém</option>${equipe.membros.filter(m => m.k !== membro.k).map(m => `<option value="${esc(m.nome || m.email)}"${antes.ajuda === (m.nome || m.email) ? " selected" : ""}>${esc(m.nome || m.email)}</option>`).join("")}</select></label></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Enviar daily", classe: "primario", onClick: async (_f, el) => {
      const dif = el.querySelector("#dyDif .on")?.dataset.dif || "Nenhuma", texto = el.querySelector("#dyTexto").value.trim().slice(0, 1900), email = String(eu.email).toLowerCase();
      const d = { data, email, nome: eu.nome || email, equipe: equipe.n, texto, dif, ajuda: el.querySelector("#dyAjuda").value, atualizadoEm: serverTimestamp() };
      try { await setDoc(doc(db, "projetos", p.id, "dailies", idDaily(data, email)), d); const j = e.resp.findIndex(x => x.data === data); const novo = { id: idDaily(data, email), ...d }; if (j >= 0) e.resp[j] = novo; else e.resp.push(novo); toast("Daily enviada.", "ok"); depois(); }
      catch (x) { toast(traduzirErro(x), "erro"); return false; }
    } }] });
  setTimeout(() => document.querySelectorAll("#dyDif [data-dif]").forEach(b => b.onclick = () => { document.querySelectorAll("#dyDif .on").forEach(x => x.classList.remove("on")); b.classList.add("on"); }), 80);
}
function htmlNotas(p, equipe, membro, e) {
  const ps = partes(p); if (!ps.length) return `<p class="pequeno">O professor ainda não definiu as áreas da nota.</p>`;
  if (!ps.some(x => x.k === e.parte)) e.parte = ps[0].k;
  const lib = !!p.mostraNota, alvo = parteDe(p, e.parte).esc === "aluno" ? membro.k : String(equipe.n), av = lib && avaliada(e.av, e.parte, alvo), nf = lib ? notaFinal(p, e.av, membro.k, equipe.n) : null;
  return `<div class="linha entre"><div><b>${lib ? "Sua nota" : "Como você será avaliado"}</b>${lib ? `<div class="grande-nota">${nf === null ? "Em avaliação" : Math.round(nf) + " / 100"}</div>` : ""}</div></div>
    <div class="pj-formula">Nota final = ${areasOn(p).map(a => `${esc(a.nome)} ${a.peso}%`).join(" + ")}</div>
    <div class="abas-turmas" role="tablist">${ps.map(x => `<button type="button" class="aba-turma${x.k === e.parte ? " ativa" : ""}" data-parte="${x.k}">${esc(x.nome)}</button>`).join("")}</div>
    ${critsDe(p, e.parte, alvo).map((c, i) => { const nc = notaCrit(p, e.av, e.parte, i, alvo), ds = av ? (e.av[e.parte + "|" + alvo]?.descontos || []).filter(d => d.crit === i) : [];
      return `<div class="pj-cr"><div class="pj-cr-l pj-cr-aluno"><span>${esc(c.nome)}</span>${av ? `<span class="trilho"><i style="width:${c.pts ? Math.round(nc / c.pts * 100) : 0}%"></i></span>` : "<span></span>"}<span class="pj-pt pequeno">vale ${c.pts}</span></div>
        ${ds.map(d => `<div class="pj-desc"><span class="chip ${d.grav === "critica" ? "err" : d.grav === "alta" ? "aviso" : "off"}">${esc(GRAV[d.grav]?.nome || "")}</span> ${esc(d.motivo)} <span class="pequeno">· perdeu ${d.pts < 1 ? "menos de 1 ponto" : "cerca de " + Math.round(d.pts) + (Math.round(d.pts) > 1 ? " pontos" : " ponto")}</span></div>`).join("")}</div>`; }).join("")}
    ${lib && !av ? '<p class="pequeno">Esta área ainda não foi avaliada.</p>' : ""}`;
}

function relatar(p, equipe, membro, eu) {
  drawer({ titulo: "Relato privado", corpoHTML: `<div class="pj"><p class="pequeno">Só os professores veem. Não muda a nota sozinho.</p>
    <label>Sobre quem?<select id="rlSobre"><option value="">Não citar colega</option>${equipe.membros.filter(m => m.k !== membro.k).map(m => `<option value="${esc(m.nome || m.email)}">${esc(m.nome || m.email)}</option>`).join("")}</select></label>
    <label style="display:block;margin-top:10px">O que está acontecendo?<textarea id="rlTexto" rows="5"></textarea></label></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Enviar", classe: "primario", onClick: async (_f, el) => {
      const texto = el.querySelector("#rlTexto").value.trim().slice(0, 1900); if (!texto) { toast("Escreva o relato.", "erro"); return false; }
      try { await addDoc(collection(db, "projetos", p.id, "relatos"), { email: String(eu.email).toLowerCase(), nome: eu.nome || eu.email, equipe: equipe.n, sobre: el.querySelector("#rlSobre").value, texto, data: hojeISO(), atualizadoEm: serverTimestamp() }); toast("Relato enviado.", "ok"); }
      catch (x) { toast(traduzirErro(x), "erro"); return false; }
    } }] });
}
