// 📄 Planilha de notas: lê .csv e .xlsx (sem biblioteca) e casa com os alunos e as avaliações. Nada é gravado aqui.
import { lerNota, um } from "./notas-calculo.js";

export function lerCSV(texto) {
  const s = String(texto).replace(/^﻿/, ""), primeira = s.split(/\r?\n/)[0] || "";
  const sep = [";", "\t", ","].sort((a, b) => primeira.split(b).length - primeira.split(a).length)[0];
  const linhas = []; let l = [], c = "", aspas = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (aspas) { if (ch === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else aspas = false; } else c += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === sep) { l.push(c); c = ""; }
    else if (ch === "\n") { l.push(c); linhas.push(l); l = []; c = ""; }
    else if (ch !== "\r") c += ch;
  }
  if (c || l.length) { l.push(c); linhas.push(l); }
  return linhas.filter(x => x.some(v => v.trim()));
}

// .xlsx = zip com XML: devolve as linhas da primeira planilha
export async function lerXLSX(buffer) {
  const u8 = new Uint8Array(buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let fim = u8.length - 22;
  while (fim >= 0 && dv.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error("Arquivo .xlsx inválido.");
  const arquivos = {};
  for (let i = 0, p = dv.getUint32(fim + 16, true); i < dv.getUint16(fim + 10, true); i++) {
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), nNome = dv.getUint16(p + 28, true), local = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nNome));
    const ini = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    arquivos[nome] = { metodo, dados: u8.subarray(ini, ini + tam) };
    p += 46 + nNome + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  const ler = async nome => {
    const a = arquivos[nome];
    if (!a) return "";
    if (a.metodo === 0) return new TextDecoder().decode(a.dados);
    return new Response(new Blob([a.dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  };
  const xml = s => new DOMParser().parseFromString(s, "application/xml");
  const textos = [...xml(await ler("xl/sharedStrings.xml") || "<sst/>").getElementsByTagName("si")].map(si => [...si.getElementsByTagName("t")].map(t => t.textContent).join(""));
  const folha = Object.keys(arquivos).filter(n => /^xl\/worksheets\/.*\.xml$/.test(n)).sort()[0];
  if (!folha) throw new Error("Não achei nenhuma planilha no arquivo.");
  return [...xml(await ler(folha)).getElementsByTagName("row")].map(row => {
    const l = [];
    for (const c of row.getElementsByTagName("c")) {
      const col = [...(c.getAttribute("r") || "").replace(/\d+/g, "")].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1;
      const tipo = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      l[col < 0 ? l.length : col] = tipo === "s" ? textos[Number(v)] || "" : tipo === "inlineStr" ? c.textContent : v;
    }
    return Array.from(l, x => x ?? "");
  }).filter(l => l.some(v => String(v).trim()));
}

const limpa = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9@.]+/g, " ").trim();

// linhas = [[cabeçalho], ...]; alunos = [{ chave, nome, email }]; avaliacoes = [{ id, sigla, nome }]
export function casarPlanilha(linhas, alunos, avaliacoes) {
  const cab = (linhas[0] || []).map(limpa);
  const colEmail = cab.findIndex(c => /e ?mail/.test(c)), colNome = cab.findIndex(c => /^(nome|aluno|estudante)/.test(c)), colMedia = cab.findIndex(c => /^media/.test(c));
  const colunas = cab.map((c, i) => ({ i, av: c && avaliacoes.find(a => limpa(a.sigla) === c || limpa(a.nome) === c) })).filter(x => x.av && x.i !== colNome && x.i !== colEmail);
  const itens = [], semAluno = [], invalidas = [];
  for (const l of linhas.slice(1)) {
    const email = colEmail >= 0 ? String(l[colEmail] || "").trim().toLowerCase() : "", nome = colNome >= 0 ? limpa(l[colNome]) : "";
    const aluno = alunos.find(a => email && a.email === email) || alunos.find(a => nome && limpa(a.nome) === nome);
    if (!aluno) { semAluno.push(l[colNome] || l[colEmail] || "(sem nome)"); continue; }
    const notas = {};
    for (const { i, av } of colunas) {
      const n = lerNota(l[i]);
      if (Number.isNaN(n)) invalidas.push(`${aluno.nome} · ${av.sigla}: "${l[i]}"`);
      else if (n !== null) notas[av.id] = n;
    }
    const media = colMedia >= 0 ? lerNota(l[colMedia]) : null;
    itens.push({ aluno, notas, media: Number.isFinite(media) ? um(media) : null });
  }
  return { colunas: colunas.map(c => c.av), itens, semAluno, invalidas, temChave: colEmail >= 0 || colNome >= 0 };
}
