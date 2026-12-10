// Configuração → 💾 Backup: baixa os dados do sistema num arquivo .json (só administrador).
// Formato: { documentos: { "caminho/do/documento": { campos } } } — o caminho é o mesmo do Firestore, para dar
// para devolver ao banco. Datas viram {"__data": "..."} e os pedaços de PDF viram {"__bytes": "base64"}.
// Fica de FORA de propósito: config/ia (a chave da IA). O arquivo tem dados de alunos: guardar em lugar seguro.
import { db, toast, traduzirErro } from "./common.js?v=20261209a";
import { collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// [coleção, subcoleções] — subcoleção pode ter a própria lista: ["diario", ["comentarios"]]
const BASICO = [
  ["turmas"], ["provas"], ["tentativas", [["respostas"], ["correcoes"], ["saidas"]]], ["notas", [["alunos"], ["historico"]]],
  ["equipe"], ["planos", [["arquivos"]]], ["cursos", [["arquivos"]]], ["criteriosOficiais"], ["recuperacoes"], ["sorteios"],
  ["evidencias"], ["apontamentos"], ["sugestoesSistema"], ["revisoesQuestoes"], ["perfis"], ["mascotes"], ["itensCustom"]
];
const BANCOS = [["bancos", [["questoes"], ["gabaritos"]]]];
const PDFS = [["materiais", [["partes"]]]];
const ACESS = [["acessibilidade", [["questoes"]]],
  ["acessibilidadePrivado", [["diario", [["comentarios"]]], ["gabaritos"], ["opcoes"], ["historico"], ["sugestoes"], ["laudos", [["partes"]]]]]];
const CONFIGS = ["geral", "gamificacao", "conquistas", "mascotes", "aulas"];

function simples(v) {
  if (v === null || typeof v !== "object") return v;
  if (typeof v.toDate === "function") return { __data: v.toDate().toISOString() };
  if (typeof v.toBase64 === "function") return { __bytes: v.toBase64() };
  if (Array.isArray(v)) return v.map(simples);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, simples(x)]));
}

export async function gerarBackup({ bancos = true, pdfs = true, acess = false, por = "" }, progresso = () => {}) {
  const documentos = {}, falhas = [];
  let n = 0;
  async function ler(caminho, subs = []) {
    let s;
    try { s = await getDocs(collection(db, ...caminho)); }
    catch (e) { falhas.push(`${caminho.join("/")}: ${traduzirErro(e)}`); return; }
    for (const d of s.docs) { documentos[[...caminho, d.id].join("/")] = simples(d.data()); n++; }
    progresso(n, caminho[0]);
    if (!subs.length) return;
    const fila = s.docs.flatMap(d => subs.map(([nome, netos]) => () => ler([...caminho, d.id, nome], netos)));
    for (let i = 0; i < fila.length; i += 12) await Promise.all(fila.slice(i, i + 12).map(f => f()));
  }
  for (const [nome, subs] of [...BASICO, ...(bancos ? BANCOS : []), ...(pdfs ? PDFS : []), ...(acess ? ACESS : [])]) await ler([nome], subs);
  for (const c of CONFIGS) {
    try { const d = await getDoc(doc(db, "config", c)); if (d.exists()) { documentos[`config/${c}`] = simples(d.data()); n++; } }
    catch (e) { falhas.push(`config/${c}: ${traduzirErro(e)}`); }
  }
  return { sistema: "prova_senai", versao: 1, geradoEm: new Date().toISOString(), por, incluiu: { bancos, pdfs, acessibilidade: acess }, total: n, falhas, documentos };
}

const CHAVE = "backup:ultimo";
const resumo = () => { const q = localStorage.getItem(CHAVE); return q ? `último neste computador: ${new Date(q).toLocaleString("pt-BR")}` : "nenhum feito neste computador"; };

export function iniciarBackup({ quem }) {
  const $ = id => document.getElementById(id);
  const botao = $("btnBackup");
  if (!botao) return;
  $("bkResumo").textContent = resumo();
  botao.onclick = async () => {
    const msg = $("msgBackup");
    botao.disabled = true;
    msg.textContent = "Lendo os dados…";
    try {
      const b = await gerarBackup({ bancos: $("bkBancos").checked, pdfs: $("bkPdfs").checked, acess: $("bkAcess").checked, por: quem() },
        (n, onde) => { msg.textContent = `Lendo os dados… ${n} documentos (${onde})`; });
      const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `backup-provas-${b.geradoEm.slice(0, 16).replace(/[T:]/g, "-")}.json` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (!b.falhas.length) { localStorage.setItem(CHAVE, b.geradoEm); $("bkResumo").textContent = resumo(); }
      msg.textContent = b.falhas.length
        ? `⚠ Backup INCOMPLETO: ${b.total} documentos baixados, mas ${b.falhas.length} parte(s) falharam. ${b.falhas.slice(0, 3).join(" · ")}`
        : `✅ Backup baixado: ${b.total} documentos. Guarde o arquivo num lugar seguro (tem dados dos alunos).`;
      toast(b.falhas.length ? "Backup incompleto: veja o aviso." : "Backup baixado.", b.falhas.length ? "erro" : "ok");
    } catch (e) { msg.textContent = "⚠ Não foi possível fazer o backup. " + traduzirErro(e); console.error(e); }
    botao.disabled = false;
  };
}
