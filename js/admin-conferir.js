// 🔍 Conferir notas: procura incongruências na prova aberta em Resultados. Só mostra, não grava nada.
import { esc, modal } from "./common.js?v=20261208a";

const limpa = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const num = n => String(Math.round(n * 100) / 100).replace(".", ",");
const curto = (s, n = 110) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
const nome = l => l.t.nome || l.t.email;

// linhas = as de Resultados (só quem entregou entra na conta)
export function conferir(linhas) {
  const fin = linhas.filter(l => l.t.finalizadaEm);
  const porQuestao = new Map();
  for (const l of fin) for (const x of l.itens) {
    if (!porQuestao.has(x.qid)) porQuestao.set(x.qid, []);
    porQuestao.get(x.qid).push({ l, x });
  }
  const pendentes = [], desiguais = [], zeroLongo = [], suspeitas = [];
  for (const usos of porQuestao.values()) {
    const q = usos[0].x.q, enunciado = curto(q.enunciado);
    const semNota = usos.filter(u => u.x.status === "revisar");
    if (semNota.length) pendentes.push({ enunciado, alunos: semNota.map(u => nome(u.l)) });

    if (q.tipo === "dissertativa") {
      const iguais = new Map();
      for (const u of usos) {
        const k = typeof u.x.r === "string" ? limpa(u.x.r) : "";
        if (!k || u.x.perdida || u.x.status === "revisar") continue;
        if (!iguais.has(k)) iguais.set(k, []);
        iguais.get(k).push(u);
      }
      for (const g of iguais.values()) if (new Set(g.map(u => u.x.pontos)).size > 1)
        desiguais.push({ enunciado, resposta: curto(g[0].x.r), notas: g.map(u => `${nome(u.l)}: ${num(u.x.pontos)} de ${num(u.x.peso)}`) });
      for (const u of usos) if (u.x.ia && u.x.pontos === 0 && String(u.x.r ?? "").trim().length >= 60)
        zeroLongo.push({ enunciado, aluno: nome(u.l), resposta: curto(u.x.r, 220), comentario: u.x.comentario });
    }

    const valem = usos.filter(u => !u.x.perdida && u.x.status !== "revisar" && u.x.status !== "em_branco");
    const zeros = valem.filter(u => u.x.pontos === 0);
    if (valem.length >= 5 && zeros.length / valem.length >= 0.75) {
      let detalhe = "";
      if (q.tipo === "alternativa" && Array.isArray(q.alternativas)) {
        const votos = new Map(); zeros.forEach(u => votos.set(Number(u.x.r), (votos.get(Number(u.x.r)) || 0) + 1));
        const [i, n] = [...votos].sort((a, b) => b[1] - a[1])[0];
        const certa = usos[0].x.g?.correta;
        const texto = k => curto(typeof q.alternativas[k] === "string" ? q.alternativas[k] : q.alternativas[k]?.texto, 90);
        detalhe = `Gabarito: "${texto(Number(certa))}". Mais marcada (${n}): "${texto(i)}".`;
      }
      suspeitas.push({ enunciado, zeros: zeros.length, total: valem.length, detalhe });
    }
  }
  const encerrados = fin.filter(l => l.t.encerradaPor === "trocasDeAba")
    .map(l => ({ aluno: nome(l), nota: l.nota, semResposta: l.itens.filter(x => x.status === "em_branco" || x.perdida).length }))
    .filter(e => e.semResposta);
  return { total: fin.length, pendentes, desiguais, zeroLongo, suspeitas, encerrados };
}

export function conferenciaHTML(r) {
  const bloco = (titulo, itens, f) => itens.length ? `<h3>${titulo} <span class="pequeno">(${itens.length})</span></h3><ul>${itens.map(i => `<li style="margin:6px 0">${f(i)}</li>`).join("")}</ul>` : "";
  const html =
    bloco("🟡 Ainda sem correção", r.pendentes, p => `${esc(p.enunciado)}<br><span class="pequeno">${p.alunos.length} aluno(s): ${esc(p.alunos.join(", "))}</span>`) +
    bloco("⚖ Mesma resposta, notas diferentes", r.desiguais, d => `${esc(d.enunciado)}<br><span class="pequeno">Resposta: "${esc(d.resposta)}"<br>${d.notas.map(esc).join(" · ")}</span>`) +
    bloco("🤖 A IA deu zero para uma resposta longa", r.zeroLongo, z => `<b>${esc(z.aluno)}</b> · ${esc(z.enunciado)}<br><span class="pequeno">"${esc(z.resposta)}"${z.comentario ? `<br>IA: ${esc(z.comentario)}` : ""}</span>`) +
    bloco("❓ Questões que quase todos erraram (conferir o gabarito)", r.suspeitas, s => `${esc(s.enunciado)}<br><span class="pequeno">${s.zeros} de ${s.total} zeraram. ${esc(s.detalhe)}</span>`) +
    bloco("⛔ Encerrados por falta de vidas com questões sem resposta", r.encerrados, e => `<b>${esc(e.aluno)}</b>: nota ${num(e.nota)}, ${e.semResposta} questão(ões) sem resposta`);
  return `<p class="pequeno">${r.total} prova(s) entregue(s). Isto só aponta o que vale olhar: nada é alterado.</p>` + (html || "<p>✅ Não achei nenhuma incongruência.</p>");
}

export function abrirConferencia(linhas, prova) {
  modal({ titulo: `Conferir notas — ${prova?.titulo || "prova"}`, largo: true, ok: "Fechar", conteudo: conferenciaHTML(conferir(linhas)) });
}
