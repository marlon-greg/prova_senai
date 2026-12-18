// Painel do professor: equipe e configuração. (Separado do admin.js.)
import { db, esc, $, toast, SUPER_ADMIN, confirmar, traduzirErro, HORARIO_PADRAO } from "./common.js?v=20261209a";
import { iniciarBackup } from "./admin-backup.js?v=20261210b";
import { drawer } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, ehAdmin, setHorarioCfg, setMinimoTopico } from "./admin-nucleo.js?v=20261218a";
import { semAcento } from "./admin-somativas.js?v=20261218a";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ EQUIPE
let equipeCache = [];
const ROT_PAPEL = { admin: "admin", professor: "professor", auxiliar: "auxiliar", inclusao: "auxiliar de inclusão" };
export async function carregarEquipe() {
  const s = await getDocs(collection(db, "equipe"));
  equipeCache = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.nome || a.id).localeCompare(b.nome || b.id, "pt-BR"));
  desenharEquipe();
}
function desenharEquipe() {
  const b = semAcento($("#feBusca").value.trim()), fp = $("#fePapel").value;
  const lista = equipeCache.filter(m => (!b || semAcento(`${m.id} ${m.nome || ""}`).includes(b)) && (!fp || m.papel === fp));
  const corPapel = { admin: "navy", professor: "info", inclusao: "warn", auxiliar: "off" };
  $("#feContagem").textContent = `${lista.length} de ${equipeCache.length} pessoa(s)`;
  $("#listaEquipe").innerHTML = `<div class="tabela sem-borda tabela-alunos"><table><thead><tr><th>E-mail</th><th>Nome</th><th>Papel</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>
    ${!b && !fp ? `<tr><td>${esc(SUPER_ADMIN)}</td><td>—</td><td><span class="chip ok">admin principal</span></td><td class="td-acoes"><span class="meta-txt eq-fixo">fixo nas regras</span></td></tr>` : ""}` +
    lista.map(m => `<tr><td>${esc(m.id)}</td><td>${esc(m.nome || "")}</td><td>${ehAdmin() && m.id !== eu.email ? `<select class="sel-papel ${corPapel[m.papel] || "off"}" data-papel="${esc(m.id)}" aria-label="Cargo de ${esc(m.nome || m.id)}">${Object.entries(ROT_PAPEL).map(([k, r]) => `<option value="${k}"${m.papel === k ? " selected" : ""}>${esc(r)}</option>`).join("")}</select>` : `<span class="chip ${corPapel[m.papel] || "off"}">${esc(ROT_PAPEL[m.papel] || m.papel)}</span>${m.id === eu.email ? ` <span class="meta-txt">(você)</span>` : ""}`}</td><td class="td-acoes">${ehAdmin() && m.id !== eu.email ? `<button class="discreto vermelho mini" data-rm="${m.id}">Remover</button>` : ""}</td></tr>`).join("") + "</tbody></table></div>";
  // trocar o cargo (só admin; ninguém muda o próprio cargo, para não se trancar fora)
  document.querySelectorAll("[data-papel]").forEach(sel => sel.onchange = async () => {
    const m = equipeCache.find(x => x.id === sel.dataset.papel), novo = sel.value;
    const efeito = { admin: "Passa a ter acesso a tudo, inclusive equipe, configuração e gamificação.", professor: "Cria e edita provas, bancos, turmas e corrige.",
      auxiliar: "Acompanha as provas e os resultados, sem editar.", inclusao: "Vê só os alunos com acessibilidade vinculados a ela e o diário deles." }[novo] || "";
    if (!(await confirmar(`Mudar o cargo de ${m.nome || m.id} de ${ROT_PAPEL[m.papel] || m.papel} para ${ROT_PAPEL[novo]}?\n\n${efeito}`, { titulo: "Mudar cargo", ok: "Mudar cargo" }))) { sel.value = m.papel; return; }
    try { await updateDoc(doc(db, "equipe", m.id), { papel: novo, atualizadoEm: serverTimestamp(), atualizadoPor: eu.email }); m.papel = novo; toast(`Cargo de ${m.nome || m.id}: ${ROT_PAPEL[novo]}. Vale a partir do próximo acesso dele(a).`, "ok"); desenharEquipe(); }
    catch (e) { sel.value = m.papel; toast(traduzirErro(e), "erro"); }
  });
  document.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => { if (await confirmar("Remover " + b.dataset.rm + " da equipe?", { titulo: "Remover membro", ok: "Remover", perigo: true })) { await deleteDoc(doc(db, "equipe", b.dataset.rm)); carregarEquipe(); } });
}
naCarga(() => {
$("#feBusca").oninput = $("#fePapel").onchange = () => desenharEquipe();
});
let drawerEquipe = null;
naCarga(() => {
$("#btnNovoMembro").onclick = () => {
  if (!ehAdmin()) return toast("Só admin cadastra equipe.", "erro");
  drawerEquipe = drawer({ titulo: "Novo membro da equipe", corpo: $("#formEquipe"), aoFechar: () => { $("#formEquipe").classList.add("oculto"); drawerEquipe = null; },
    acoes: [{ t: "Cancelar", classe: "leve" }, { t: "Adicionar", onClick: () => { $("#btnAddEquipe").click(); return false; } }] });
};
$("#btnAddEquipe").onclick = async () => {
  if (!ehAdmin()) return toast("Só admin cadastra equipe.", "erro");
  const email = $("#eEmail").value.trim().toLowerCase(); if (!email.includes("@")) return toast("E-mail inválido.", "erro");
  const jaTem = equipeCache.find(m => m.id === email), papel = ROT_PAPEL[$("#ePapel").value] || $("#ePapel").value;
  if (!(await confirmar(jaTem ? `${email} já está na equipe como ${ROT_PAPEL[jaTem.papel] || jaTem.papel}. Trocar o papel para ${papel}?` : `Adicionar ${email} à equipe como ${papel}? A pessoa passa a ter acesso ao painel com as permissões desse papel.`, { titulo: jaTem ? "Trocar papel" : "Adicionar à equipe", ok: jaTem ? "Trocar papel" : "Adicionar" }))) return;
  await setDoc(doc(db, "equipe", email), { email, nome: $("#eNome").value.trim(), papel: $("#ePapel").value, criadoEm: serverTimestamp(), criadoPor: eu.email });
  $("#eEmail").value = ""; $("#eNome").value = ""; toast("Cadastrado", "ok"); drawerEquipe?.fechar(); carregarEquipe();
};
});

// ============================================================ CONFIG
export async function carregarConfig() {
  $("#cardBackup").classList.toggle("oculto", !ehAdmin());
  iniciarBackup({ quem: () => eu.email });
  const c = await getDoc(doc(db, "config", "geral"));
  $("#cDominios").value = (c.exists() ? c.data().dominiosAlunos || [] : []).join(", ");
  $("#cMinimo").value = Number(c.data()?.minimoPorTopico) > 0 ? c.data().minimoPorTopico : 50;
  $("#cCorretor").value = c.exists() ? c.data().urlCorretor || "" : "";
  const h = c.data()?.horario?.inicio ? c.data().horario : HORARIO_PADRAO;
  $("#cHIni").value = h.inicio; $("#cHFim").value = h.fim; $("#cHInt").value = (h.intervalos || []).map(i => `${i.nome} | ${i.inicio} | ${i.fim}`).join("\n");
}
const urlCorretorDigitada = () => $("#cCorretor").value.trim().replace(/\/+$/, "");
naCarga(() => {
$("#btnTestarCorretor").onclick = async () => {
  const url = urlCorretorDigitada();
  if (!/^https:\/\//.test(url)) return toast("Cole o endereço do servidor (começa com https://).", "erro");
  $("#msgConfig").textContent = "Testando o servidor…";
  try {
    const d = await (await fetch(url)).json();
    $("#msgConfig").textContent = d.ok && d.configurado ? "✅ Servidor no ar e configurado."
      : d.ok ? "⚠ Servidor no ar, mas faltam variáveis no Cloudflare: " + (d.faltando || []).join(", ") : "⚠ Resposta inesperada do servidor.";
  } catch (e) { $("#msgConfig").textContent = "⚠ Não consegui falar com o servidor. Confira o endereço e se o Worker foi publicado (Deploy)."; }
};
$("#btnSalvarConfig").onclick = async () => {
  if (!ehAdmin()) return toast("Só admin altera a configuração.", "erro");
  const dominios = $("#cDominios").value.split(",").map(s => s.trim().toLowerCase()).filter(Boolean), url = urlCorretorDigitada();
  if (url && !/^https:\/\/[\w.-]+(\/.*)?$/.test(url)) return toast("O endereço do servidor precisa começar com https://.", "erro");
  const hora = x => /^\d{2}:\d{2}$/.test(x) ? x : null;
  const intervalos = $("#cHInt").value.split("\n").map(l => l.split("|").map(x => x.trim())).filter(x => x[0]).map(([nome, ini, fim]) => ({ nome, inicio: hora(ini), fim: hora(fim) }));
  if (!hora($("#cHIni").value) || !hora($("#cHFim").value) || intervalos.some(i => !i.inicio || !i.fim)) return toast("Horário inválido: use HH:MM (ex.: Almoço | 11:00 | 12:00).", "erro");
  const horario = { inicio: $("#cHIni").value, fim: $("#cHFim").value, intervalos };
  if (!(await confirmar("Salvar as alterações na configuração? Domínios dos alunos, servidor da IA e horário valem para todo o sistema.", { titulo: "Salvar configuração", ok: "Salvar" }))) return;
  const minimo = Math.max(1, Math.round(Number($("#cMinimo").value) || 50));
  await setDoc(doc(db, "config", "geral"), { dominiosAlunos: dominios, urlCorretor: url, horario, minimoPorTopico: minimo }, { merge: true });
  setMinimoTopico(minimo);
  setHorarioCfg(horario);
  $("#msgConfig").textContent = "Salvo: " + dominios.join(", ") + (url ? ` · servidor de correção: ${url}` : " · sem servidor de correção");
};
});

export const montarTelaEquipe = () => aoCarregar.forEach(f => f());
