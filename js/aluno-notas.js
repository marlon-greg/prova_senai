// 📒 Aba Notas do aluno: lê só boletins/{meu e-mail}/materias (as regras não deixam ler o de mais ninguém).
import { db, esc, dataCurta } from "./common.js?v=20261209a";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { br, textoSituacao, SITUACOES_NOTA } from "./notas-calculo.js?v=20261208a";
import { semestreLongo } from "./ui.js";

const tom = (m, corte) => m === null ? "off" : m >= corte ? "boa" : "baixa";
const anel = (m, corte) => `<div class="bn-anel ${tom(m, corte)}" style="--p:${m ?? 0}"><b>${br(m)}</b><span>${m === null ? "sem nota" : "média"}</span></div>`;

// prontos = boletins já montados (aluno de demonstração): não lê o banco
export async function desenharNotasAluno(box, email, prontos = null) {
  if (!box || !email) return;
  if (!box.dataset.lido) box.innerHTML = `<p class="pequeno">Carregando…</p>`;
  let lista;
  try {
    lista = prontos || (await getDocs(query(collection(db, "boletins", String(email).toLowerCase(), "materias"), where("liberado", "==", true)))).docs.map(d => d.data());
  } catch (e) { console.warn("notas", e); box.innerHTML = `<p class="pequeno">Não consegui carregar as notas agora. Tente de novo mais tarde.</p>`; return; }
  box.dataset.lido = "1";
  lista.sort((a, b) => b.periodo.localeCompare(a.periodo) || a.materia.localeCompare(b.materia, "pt-BR"));
  if (!lista.length) { box.innerHTML = `<h2>📒 Minhas notas</h2><p class="pequeno lp-nada">O professor ainda não liberou as notas por aqui.</p>`; return; }
  const cartoes = () => {
    box.innerHTML = `<h2>📒 Minhas notas</h2><div class="bn-cartoes">${lista.map((b, i) => `<button type="button" class="bn-cartao" data-i="${i}" style="--cor:hsl(${(i * 67 + 215) % 360} 60% 38%)">
      <span class="bn-mat">${esc(b.materia)}</span><span class="bn-per">${esc(semestreLongo(b.periodo))}</span><b>${br(b.media)}</b><span class="bn-sit">${esc(textoSituacao(b.situacao, b.corte))}</span></button>`).join("")}</div>
      <p class="pequeno">A média não considera a frequência.</p>`;
    box.querySelectorAll("[data-i]").forEach(c => c.onclick = () => detalhe(lista[Number(c.dataset.i)]));
  };
  const detalhe = b => {
    const falta = b.falta && (b.falta.tipo === "garantido" ? `🎉 Os ${br(b.corte)} já estão garantidos no que foi lançado. Siga firme!`
      : b.falta.tipo === "impossivel" ? `💪 Só com o que falta não dá mais para chegar a ${br(b.corte)}. Fale com o professor sobre a recuperação: ainda há caminho.`
      : `🎯 Para fechar ${br(b.corte)}, você precisa de média <b>${br(b.falta.nota)}</b> no que ainda não foi lançado.`);
    const emRec = b.situacao === "recuperacao" || b.situacao === "atencao" || b.recuperacao?.length;
    const nota = i => i.estado === "ok" ? br(i.nota) : i.estado === "sem" ? "0" : i.estado === "correcao" ? "em correção" : "ainda não lançada";
    const obs = i => [i.estado === "sem" ? "faltou ou sem nota" : "", i.substituida ? `veio da ${i.substituida}` : "", i.rec === "recuperacao" ? "com recuperação" : i.rec === "substitutiva" ? "substitutiva" : "",
      i.recPendente ? "recuperação em correção" : "", i.estado === "futura" && i.data ? `prevista para ${dataCurta(i.data)}` : ""].filter(Boolean).join(" · ");
    box.innerHTML = `<button type="button" class="leve mini" data-voltar>← Todas as matérias</button>
      <h2>${esc(b.materia)}</h2><p class="pequeno">${esc(semestreLongo(b.periodo))} · ${b.fechado ? "nota final" : "nota provisória"}</p>
      <div class="bn-topo">${anel(b.media, b.corte)}<div><span class="chip ${SITUACOES_NOTA[b.situacao]?.tom || "off"}">${esc(textoSituacao(b.situacao, b.corte))}</span>${falta ? `<p>${falta}</p>` : ""}</div></div>
      ${b.recado ? `<div class="aviso-box">💬 <b>Recado do professor:</b> ${esc(b.recado)}</div>` : ""}
      <ul class="bn-lista">${b.itens.map(i => `<li><div class="bn-l1"><b>${esc(i.nome)}</b><span class="bn-nota ${i.estado === "ok" ? tom(i.nota, b.corte) : i.estado === "sem" ? "baixa" : "off"}">${nota(i)}</span></div>
        <div class="bn-trilho"><span class="${tom(i.nota, b.corte)}" style="width:${i.estado === "ok" ? i.nota : 0}%"></span></div>
        <span class="pequeno">${i.substitui ? "Substitui outra nota, se for maior" : `Vale ${br(i.pct)}% da média${i.pontos === null ? "" : ` · somou ${br(i.pontos)} ponto(s)`}`}${obs(i) ? " · " + esc(obs(i)) : ""}</span></li>`).join("")}</ul>
      ${emRec ? `<div class="aviso-box"><b>🔁 Recuperação</b>${b.recuperacao?.length ? b.recuperacao.map(r => `<p>${esc(r.titulo)}${r.data ? ` · ${dataCurta(r.data)}` : ""}${r.temas?.length ? `<br><span class="pequeno">Estude: ${r.temas.map(esc).join(", ")}</span>` : ""}</p>`).join("") : `<p class="pequeno">Se a recuperação for marcada, a data e o que estudar aparecem aqui.</p>`}
        <p class="pequeno">A recuperação vale para a prova que ela recupera: fica a maior nota, e a recuperação vale no máximo ${br(b.corte)}.</p></div>` : ""}
      <p class="pequeno"><b>Como a média é calculada:</b> cada avaliação tem um peso. ${esc(b.conta)} O que ainda não foi lançado não entra. A média não considera a frequência.</p>`;
    box.querySelector("[data-voltar]").onclick = cartoes;
  };
  cartoes();
}
