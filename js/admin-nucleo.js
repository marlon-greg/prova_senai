// Painel do professor: estado e ajudas que todas as telas usam. (Separado do admin.js.)
import { turmaEhTeste } from "./area.js";
import { db, SUPER_ADMIN, HORARIO_PADRAO, materiaDaProva } from "./common.js?v=20261209a";
import { definirVinculos, outroDono } from "./vinculos.js?v=20261216a";
import { collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { turmasCache } from "./admin-turmas.js?v=20261218f";
import { bancosCache } from "./admin-somativas.js?v=20261218f";


export let eu = null;   // { email, nome, papel }
export const podeEditar = () => ["admin", "professor"].includes(eu?.papel);
export const ehAdmin = () => eu?.papel === "admin";
// somativa de matéria que, no sistema de aulas, é de OUTRO professor: só visualiza
export const podeNaProva = p => podeEditar() && !outroDono(p.turmaId, materiaDaProva(p, bancosCache), eu);
export async function carregarVinculos() {
  const [cfg, equipe] = await Promise.all([getDoc(doc(db, "config", "aulas")).catch(() => null), getDocs(collection(db, "equipe")).catch(() => null)]);
  const nomes = {}; equipe?.forEach(d => { nomes[d.id] = d.data().nome || d.id; });
  definirVinculos(cfg?.exists() ? cfg.data().materias : {}, nomes);
}
// auxiliar de inclusão: só vê os alunos vinculados a ela (aba Acessibilidade e Resultados deles)
export const ehInclusao = () => eu?.papel === "inclusao";
// pode mexer nas vidas / reabrir: professor, admin e a auxiliar de inclusão (nos alunos dela; as regras conferem)
export const podeCuidar = () => podeEditar() || ehInclusao();
export let urlCorretorCfg = "", horarioCfg = HORARIO_PADRAO, minimoTopico = 50;   // minimoTopico: meta de questões por tópico (config/geral.minimoPorTopico)
export const contaNoMinimo = q => q.revisao !== "pendente";
// turma de TESTE (ambiente de teste ou nome começando com "TESTE"/"🧪"): nela caem também as questões "a revisar"
export const ehTurmaTeste = id => turmaEhTeste(turmasCache.find(x => x.id === id));   // questão "a revisar" (escrita pela IA, ainda não aprovada) não conta   // servidor de correção/adaptação (config/geral.urlCorretor)
// o DIÁRIO da auxiliar mudou para o sistema de aulas (mesmos dados): aqui ela só faz o relatório de cada somativa (Resultados)
export const ABAS_INCLUSAO = ["resultados", "acessibilidade", "historico"];
export const URL_AULAS = "https://aulassenai.netlify.app/";
// administrador principal: o único que vê e usa a chave da IA (as regras também só deixam ele ler config/ia)
export const souDono = () => !!eu && eu.email === SUPER_ADMIN.toLowerCase();

export const setEu = valor => (eu = valor);
export const setUrlCorretorCfg = valor => (urlCorretorCfg = valor);
export const setHorarioCfg = valor => (horarioCfg = valor);
export const setMinimoTopico = valor => (minimoTopico = valor);
// chamadas que as telas fazem ao menu (quem as implementa é o admin.js, que ninguém importa)
export const acoes = {};
export const abrirAba = (...args) => acoes.abrirAba(...args);
export const abrirImportarBanco = (...args) => acoes.abrirImportarBanco(...args);
