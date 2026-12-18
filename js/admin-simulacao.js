// Painel do professor: Área de testes e configuração inicial. (Separado do admin.js.)
import { emTeste, trocarArea } from "./area.js";
import { db, esc, $, toast, apagarTentativaTeste, confirmar, traduzirErro } from "./common.js?v=20261209a";
import { tarefa } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { criarAmbiente, apagarAmbiente, existeAmbiente, SIM, ALUNOS_ACESS_SIM } from "./admin-sandbox.js";
import { eu, podeEditar, ehAdmin } from "./admin-nucleo.js?v=20261218c";

// ============================================================ SIMULAÇÃO (tudo para testar e demonstrar num lugar só)
async function estadoAmbiente() {
  const tem = await existeAmbiente();
  $("#simAmbStatus").textContent = tem ? "✅ criado" : "não criado"; $("#simAmbStatus").className = "chip " + (tem ? "ok" : "");
  $("#simAmbCriar").textContent = tem ? "↻ Recriar (volta ao começo)" : "Criar ambiente de teste";
  $("#simAmbApagar").classList.toggle("oculto", !tem);
  return tem;
}
export async function carregarSimulacao() {
  const tem = await estadoAmbiente();
  $("#simEntrar").textContent = emTeste ? "Voltar aos dados reais" : "Entrar na Área de testes";
  $("#simEntrar").onclick = () => trocarArea(!emTeste);
  $("#simEquipe").classList.toggle("oculto", !emTeste);
  if (emTeste) listarTestesEquipe().catch(e => { $("#simEquipeLista").textContent = traduzirErro(e); });
  $("#simAmbCriar").disabled = !podeEditar();
  $("#simAmbCriar").onclick = async () => {
    const recriar = await existeAmbiente();
    if (!(await confirmar(recriar ? "Recriar o ambiente de teste?\n\nOs dados de teste voltam ao começo (o que você mudou neles é desfeito). Nada de turma ou aluno real é tocado." : "Criar o ambiente de teste?\n\nSerão criados uma turma, 8 alunos fictícios, um banco, 3 provas, respostas, notas, diário e status, todos com 🧪 TESTE no nome.", { titulo: "Ambiente de teste", ok: recriar ? "Recriar" : "Criar" }))) return;
    const tf = tarefa({ titulo: recriar ? "Recriando o ambiente de teste" : "Criando o ambiente de teste", icone: "🏗", estimativaSeg: 15 });
    try { if (recriar) await apagarAmbiente({ progresso: t => tf.texto(t) }); const r = await criarAmbiente({ eu, progresso: t => tf.texto(t) });
      tf.fim(`${r.alunos} alunos, ${r.provas} provas e ${r.questoes} questões`); toast(emTeste ? "🏗 Ambiente de teste pronto!" : "🏗 Ambiente de teste pronto! Toque em Entrar na Área de testes para ver.", "ok"); }
    catch (e) { tf.erro(traduzirErro(e)); toast(traduzirErro(e) + " (as regras novas do Firestore já foram publicadas?)", "erro"); }
    estadoAmbiente(); carregarSimulacao();
  };
  $("#simAmbApagar").onclick = async () => {
    if (!(await confirmar("Excluir TODO o ambiente de teste?\n\nSai a turma 🧪 TESTE, os alunos fictícios, o banco, as 3 provas, as respostas, o diário e os status de teste. Nada real é excluído.", { titulo: "Excluir ambiente de teste", ok: "Excluir", perigo: true }))) return;
    const tf = tarefa({ titulo: "Excluindo o ambiente de teste", icone: "🗑", estimativaSeg: 10 });
    try { await apagarAmbiente({ progresso: t => tf.texto(t) }); tf.fim("Ambiente de teste excluído"); } catch (e) { tf.erro(traduzirErro(e)); }
    estadoAmbiente(); carregarSimulacao();
  };
  // SÓ dados fictícios aqui: as provas e os alunos do ambiente de teste (nada de prova ou aluno real)
  const sim = tem ? await Promise.all(SIM.provas.map(id => getDoc(doc(db, "provas", id)).catch(() => null))) : [];
  const provas = sim.filter(d => d?.exists()).map(d => ({ id: d.id, ...d.data() }));
  $("#simProva").innerHTML = provas.length ? provas.map(p => `<option value="${p.id}">${esc(p.titulo)}</option>`).join("") : `<option value="">Crie o ambiente de teste primeiro</option>`;
  $("#simComo").innerHTML = `<option value="">Aluno fictício sem adaptação</option>` + (tem ? ALUNOS_ACESS_SIM.map(a => `<option value="${esc(a.email)}">♿ ${esc(a.nome)} (fictício)</option>`).join("") : "");
  $("#simTestar").disabled = !provas.length;
  $("#simTestar").onclick = () => { const p = $("#simProva").value, como = $("#simComo").value; if (!p) return toast("Escolha uma prova.", "erro");
    window.open(`index.html?teste=${encodeURIComponent(p)}${como ? `&como=${encodeURIComponent(como)}` : ""}`, "_blank"); };
}

// testes que a equipe fez ("Testar como aluno"), inclusive em somativas reais: ficam só aqui, nunca nos Resultados
async function listarTestesEquipe() {
  const box = $("#simEquipeLista"); box.textContent = "Carregando…";
  const ts = (await getDocs(query(collection(db, "tentativas"), where("teste", "==", true)))).docs.map(d => ({ id: d.id, ...d.data() }));
  const titulos = new Map((await Promise.all([...new Set(ts.map(t => t.provaId))].map(async id => [id, (await getDoc(doc(db, "provas", id)).catch(() => null))?.data()?.titulo]))));
  box.innerHTML = ts.length ? `<ul class="lista-testes">${ts.map(t => `<li><span><b>${esc(titulos.get(t.provaId) || "Somativa excluída")}</b><br><span class="pequeno">${esc(t.nome || t.email || "")} · ${t.finalizadaEm ? "finalizada" : "em andamento"}</span></span><button type="button" class="discreto vermelho mini" data-excteste="${esc(t.id)}">Excluir</button></li>`).join("")}</ul>` : `<p class="pequeno">Nenhum teste feito pela equipe.</p>`;
  box.querySelectorAll("[data-excteste]").forEach(b => b.onclick = async () => {
    const t = ts.find(x => x.id === b.dataset.excteste);
    if (!(await confirmar("Excluir este teste da equipe?", { titulo: "Excluir teste", ok: "Excluir", perigo: true }))) return;
    try { await apagarTentativaTeste(t.uid, t.provaId); toast("Teste excluído.", "ok"); listarTestesEquipe(); } catch (e) { toast(traduzirErro(e), "erro"); }
  });
}

// primeiro acesso do superadmin: cria config/geral (sem ele a regra dos alunos não funciona)
export async function garantirConfig() {
  const c = await getDoc(doc(db, "config", "geral"));
  if (!c.exists() && ehAdmin()) await setDoc(doc(db, "config", "geral"), { dominiosAlunos: ["edu.senai.br", "aluno.senai.br"], criadoEm: serverTimestamp() });
}
