// 📣 Aviso em popup durante a prova e 📋 ocorrências com ajuste de nota (janelas do painel do professor).
import { db, esc, toast, modal, confirmar, traduzirErro } from "./common.js?v=20261209a";
import { AVISOS, MOTIVOS, AJUSTES, notaAjustada, textoAjuste, quando } from "./ocorrencias.js";
import { doc, writeBatch, runTransaction, serverTimestamp, Timestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const br = n => String(n).replace(".", ",");

// ---------- aviso ao vivo ----------
// ls = linhas de Resultados com a prova em andamento. Grava tentativa.recado; a página do aluno mostra na hora.
export async function enviarAviso(ls, eu) {
  ls = ls.filter(l => l && !l.t.finalizadaEm);
  if (!ls.length) return toast("Nenhum aluno com a prova em andamento.", "erro");
  const quem = ls.length === 1 ? (ls[0].t.nome || ls[0].t.email) : `todos que estão fazendo (${ls.length})`;
  let tipo = "", texto = "";
  const ok = await modal({
    titulo: `📣 Aviso para ${quem}`, ok: "Enviar aviso", cancelar: "Cancelar",
    conteudo: `<p class="pequeno">Abre na hora uma janela na tela do aluno. Não tira vida.</p>
      <div class="av-opcoes" role="radiogroup" aria-label="Qual aviso">${Object.entries(AVISOS).map(([k, a], i) =>
        `<label class="av-op"><input type="radio" name="avTipo" value="${k}"${i === 0 ? " checked" : ""}><span><b>${a.icone} ${a.titulo}</b><small>${a.frase || "Só o que você escrever abaixo."}</small></span></label>`).join("")}</div>
      <label for="avTexto">Seu texto (opcional: deixe vazio para mandar só o aviso)</label>
      <textarea id="avTexto" rows="2" maxlength="300"></textarea>`,
    antesDeConfirmar: c => {
      tipo = c.querySelector("input[name=avTipo]:checked")?.value || "vendo";
      texto = c.querySelector("#avTexto").value.trim();
      if (tipo === "recado" && !texto) { toast("Escreva o recado.", "erro"); return false; }
    }
  });
  if (!ok) return;
  try {
    const lote = writeBatch(db);
    ls.forEach(l => lote.update(doc(db, "tentativas", l.t.id), { recado: { tipo, texto, em: serverTimestamp(), por: eu.email } }));
    await lote.commit();
    toast(ls.length === 1 ? "Aviso enviado 📣" : `Aviso enviado para ${ls.length} alunos 📣`, "ok");
    return true;
  } catch (e) { toast("Não foi possível enviar o aviso. " + traduzirErro(e), "erro"); console.error(e); }
}
// "o aluno já viu?" (recadoVisto = horário do último aviso em que ele clicou em Entendi)
export function chipAviso(t) {
  const em = t.recado?.em?.toMillis?.();
  if (!em || t.finalizadaEm) return "";
  const a = AVISOS[t.recado.tipo] || AVISOS.recado, visto = Number(t.recadoVisto || 0) >= em;
  return `<span class="chip ${visto ? "ok" : "warn"}" title="${esc(a.titulo + (t.recado.texto ? ": " + t.recado.texto : ""))}">📣 ${visto ? "viu o aviso" : "aviso não visto"}</span>`;
}

// ---------- ocorrências ----------
// grava a lista nova e, se a prova já foi entregue, a nota que vale
async function gravar(l, mudar) {
  await runTransaction(db, async tx => {
    const ref = doc(db, "tentativas", l.t.id), d = (await tx.get(ref)).data();
    if (!d) throw new Error("A tentativa não existe mais.");
    const ocorrencias = mudar(d.ocorrencias || []);
    const dados = { ocorrencias };
    if (d.finalizadaEm) {
      const base = typeof d.notaPrevia === "number" ? d.notaPrevia : l.notaBase;
      Object.assign(dados, { notaPrevia: base, nota: notaAjustada(base, ocorrencias) });
    }
    tx.update(ref, dados);
  });
}

export async function registrarOcorrencia(l, eu) {
  if (!l) return;
  const nome = l.t.nome || l.t.email;
  let nova = null;
  const ok = await modal({
    titulo: `📋 Ocorrência de ${nome}`, ok: "Registrar", cancelar: "Cancelar",
    conteudo: `<p class="pequeno">Fica gravada na prova deste aluno e <b>ele vê</b> quando entrar na conta dele.</p>
      <label for="ocMotivo">Por quê?</label>
      <select id="ocMotivo"><option value="">Escolha um motivo…</option>${Object.entries(MOTIVOS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
      <label for="ocTexto">Explique o que aconteceu (o aluno lê este texto)</label>
      <textarea id="ocTexto" rows="3" maxlength="600"></textarea>
      <label for="ocAjuste">O que fazer com a nota?</label>
      <select id="ocAjuste">${Object.entries(AJUSTES).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
      <div id="ocPontosBox"><label for="ocPontos">Quantos pontos (a prova vale 100)</label><input type="number" id="ocPontos" min="0.5" max="100" step="0.5" value="10"></div>
      <p class="oc-previa" id="ocPrevia" role="status"></p>`,
    aoAbrir: c => {
      const $c = s => c.querySelector(s);
      const previa = () => {
        const ajuste = $c("#ocAjuste").value, usaPontos = ajuste === "diminuir" || ajuste === "aumentar";
        $c("#ocPontosBox").classList.toggle("oculto", !usaPontos);
        const depois = notaAjustada(l.notaBase, [...(l.t.ocorrencias || []), { ajuste, pontos: Number($c("#ocPontos").value) || 0 }]);
        $c("#ocPrevia").innerHTML = `Nota agora: <b>${br(l.nota)}</b> → vai ficar: <b>${br(depois)}</b>${l.t.finalizadaEm ? "" : " <span class='pequeno'>(a prova ainda não foi entregue: o ajuste vale na entrega)</span>"}`;
      };
      $c("#ocAjuste").onchange = previa; $c("#ocPontos").oninput = previa; previa();
    },
    antesDeConfirmar: c => {
      const v = s => c.querySelector(s).value;
      const motivo = v("#ocMotivo"), texto = v("#ocTexto").trim(), ajuste = v("#ocAjuste");
      const pontos = ajuste === "diminuir" || ajuste === "aumentar" ? Number(v("#ocPontos")) : 0;
      if (!motivo) { toast("Escolha o motivo.", "erro"); return false; }
      if (texto.length < 5) { toast("Explique em texto o que aconteceu.", "erro"); return false; }
      if ((ajuste === "diminuir" || ajuste === "aumentar") && !(pontos > 0 && pontos <= 100)) { toast("Escolha de 0,5 a 100 pontos.", "erro"); return false; }
      nova = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), motivo, texto, ajuste, pontos, em: Timestamp.now(), por: eu.email };
    }
  });
  if (!ok || !nova) return;
  try {
    await gravar(l, lista => [...lista, nova]);
    toast(`Ocorrência registrada na prova de ${nome}.`, "ok");
    return true;
  } catch (e) { toast("Não foi possível registrar. " + traduzirErro(e), "erro"); console.error(e); }
}

// desfazer: a ocorrência continua no histórico do professor, mas some para o aluno e a nota volta
export async function cancelarOcorrencia(l, id, eu) {
  const o = (l?.t?.ocorrencias || []).find(x => x.id === id);
  if (!o) return;
  if (!(await confirmar(`Cancelar a ocorrência "${MOTIVOS[o.motivo] || o.motivo}" de ${l.t.nome || l.t.email}?\n\nO aluno deixa de ver e a nota é recalculada sem ela.`, { titulo: "Cancelar ocorrência", ok: "Cancelar ocorrência", perigo: true }))) return;
  try {
    await gravar(l, lista => lista.map(x => x.id === id ? { ...x, cancelada: { em: Timestamp.now(), por: eu.email } } : x));
    toast("Ocorrência cancelada.", "ok");
    return true;
  } catch (e) { toast("Não foi possível cancelar. " + traduzirErro(e), "erro"); console.error(e); }
}

// bloco no detalhe do aluno (Resultados → Ver)
export function ocorrenciasProfessorHTML(l, podeEditar) {
  const lista = l.t.ocorrencias || [];
  if (!lista.length && !podeEditar) return "";
  return `<div class="bloco ocorrencias-prof"><div class="linha acoes"><b>📋 Ocorrências e ajuste de nota</b>${podeEditar ? `<button type="button" class="leve mini" data-ocorrencia="${l.t.id}">+ Registrar ocorrência</button>` : ""}</div>
    ${lista.length ? `<ul>${lista.map(o => `<li class="${o.cancelada ? "cancelada" : ""}"><div><b>${esc(MOTIVOS[o.motivo] || o.motivo)}</b> <span class="oc-ajuste ${o.ajuste}">${textoAjuste(o)}</span>${o.cancelada ? ` <span class="tag">cancelada</span>` : ""}</div>
      <div class="oc-texto">${esc(o.texto)}</div><div class="pequeno">${quando(o)} · ${esc(o.por || "")}${podeEditar && !o.cancelada ? ` <button type="button" class="discreto mini" data-oc-cancelar="${esc(o.id)}">cancelar</button>` : ""}</div></li>`).join("")}</ul>` : `<p class="pequeno">Nenhuma ocorrência nesta prova.</p>`}</div>`;
}
