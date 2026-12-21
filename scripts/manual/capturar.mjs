// Gera os prints (e, com --video, os vídeos) do manual a partir do painel em MODO DEMO: o Firebase é trocado por um falso
// (firebase-falso.mjs) com dados fictícios. Uso: node scripts/manual/capturar.mjs [--video]
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { ORDEM } from "../../js/tutorial-roteiros.js"; import { MODULOS } from "./firebase-falso.mjs"; import { DADOS } from "./dados-demo.mjs";
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const PW = process.env.PW_PATH || ["/mnt/d/DOCUMENTOS/GITHUB/Flavia_Prudencio-1/node_modules/playwright", "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROMIUM = process.env.CHROMIUM || fs.readdirSync(process.env.HOME + "/.cache/ms-playwright").filter(d => /^chromium-\d+$/.test(d)).sort().pop();
const exe = process.env.CHROMIUM_EXE || `${process.env.HOME}/.cache/ms-playwright/${CHROMIUM}/chrome-linux64/chrome`;
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(raiz, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); fs.readFile(p, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { "content-type": (TIPOS[path.extname(p)] || "application/octet-stream") + "; charset=utf-8" }), r.end(b))); });
await new Promise(ok => srv.listen(0, ok)); const base = `http://localhost:${srv.address().port}`;
const saida = path.join(raiz, "img/manual"); fs.mkdirSync(saida, { recursive: true });
const browser = await chromium.launch({ executablePath: exe });
const VIDEO = process.argv.includes("--video");
const ITENS = [["u-0001", "DETS-I-1A-27CTS"], ["u-0002", "DETS-I-2A-26CTS"], ["u-0003", "DETS-I-3A-26CTS"]].map(([turma_id, turma]) => ({ turma, turma_id, uc: "BD", uc_nome: "Banco de Dados", semestre: "2º/2026", papel: "principal" }));
async function novoCtx(nomeVideo) {
  const ctx = await browser.newContext({ viewport: { width: +(process.env.VW || 1280), height: +(process.env.VH || 800) }, locale: "pt-BR", ...(nomeVideo ? { recordVideo: { dir: path.join(saida, "_video"), size: { width: 1280, height: 800 } } } : {}) });
  const jwt = "x." + Buffer.from(JSON.stringify({ exp: 4102444800 })).toString("base64") + ".y";
  await ctx.addInitScript(([d, j]) => { window.__DADOS_DEMO__ = d; sessionStorage.setItem("planejamento:idtoken", JSON.stringify({ token: j, exp: 4102444800000 })); }, [DADOS, jwt]);
  await ctx.route(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+)\.js/, r => r.fulfill({ contentType: "text/javascript", body: MODULOS[r.request().url().match(/(firebase-[a-z]+)\.js/)[1]] }));
  await ctx.route(/gestao-horario[^/]*\/api\/planos\/meus/, r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ itens: ITENS }) }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.abort());
  return ctx;
}
const ctx = await novoCtx(false);
const pg = await ctx.newPage(); pg.on("pageerror", e => console.log("ERRO:", e.message)); pg.on("console", m => m.type() === "error" && console.log("console:", m.text().slice(0, 160)));
const foto = async (nome, alvo) => { await pg.waitForTimeout(500); await pg.evaluate(() => document.getElementById("toast")?.remove()).catch(() => {}); await (alvo ? pg.locator(alvo).first() : pg).screenshot({ path: path.join(saida, nome + ".png") }); console.log("ok", nome); };
await pg.goto(base + "/admin.html"); await pg.waitForSelector(".menu-lateral", { timeout: 15000 });
if (process.env.ABA_UI) {   // só tira um print de cada aba pedida (revisão visual): ABA_UI=bancos,turmas VW=1900 VH=1030
  for (const k of process.env.ABA_UI.split(",")) { await pg.click('[data-aba="' + k + '"]'); await pg.waitForTimeout(1200); if (process.env.ABRIR) await pg.evaluate(sel => document.querySelectorAll(sel).forEach(d => d.open = true), process.env.ABRIR); await pg.waitForTimeout(300); await pg.screenshot({ path: "/tmp/claude-1000/s/936896767056/scratchpad/ui-" + k + ".png", fullPage: !!process.env.FULL }); }
  process.exit(0);
}
if (process.env.TESTE_TUTORIAL) {   // percorre todas as lições do tutorial e mostra quantos passos apareceram (os que faltam foram pulados)
  const { LICOES, LICOES_TELAS } = await import("../../js/tutorial-roteiros.js");
  for (const l of [...LICOES, ...LICOES_TELAS].filter(x => !process.env.SO || x.id.includes(process.env.SO))) {
    await pg.click("#btnTutorial"); await pg.click('.tut-lista [data-l="' + l.id + '"]'); const vistos = [];
    for (let k = 0; k < 30; k++) { await pg.waitForSelector(".tut-balao [data-prox]", { state: "visible", timeout: 12000 }).catch(() => {}); const t = await pg.locator(".tut-balao h3").textContent().catch(() => null); if (!t) break; vistos.push(t);
      if (process.env.SHOTS) await pg.screenshot({ path: "/tmp/claude-1000/s/936896767056/scratchpad/tut-" + l.id + "-" + k + ".png" });
      const fim = await pg.locator(".tut-balao [data-prox]").textContent(); await pg.click(".tut-balao [data-prox]"); await pg.waitForTimeout(200); if (/Terminar/.test(fim)) break; }
    await pg.keyboard.press("Escape"); await pg.evaluate(() => document.querySelectorAll("[data-fechar]").forEach(b => b.click())); await pg.waitForTimeout(300);
    console.log(vistos.length + "/" + l.passos.length, l.id, vistos.length < l.passos.length ? "PULOU: " + l.passos.map(x => x.t).filter(t => !vistos.includes(t)).join(" | ") : "");
  }
  process.exit(0);
}
await pg.click('[data-aba="turmas"]'); await pg.waitForTimeout(800);
await pg.click("#btnNovaTurma"); await pg.waitForTimeout(1500); await foto("turmas-atualizar");
await pg.locator("#listaTurmas details summary").first().click(); await foto("turmas-lista");
await pg.locator("[data-edt]").first().click(); await foto("turmas-alunos");
const aba = async a => { await pg.keyboard.press("Escape"); await pg.click('[data-aba="' + a + '"]'); await pg.waitForTimeout(900); };
await aba("provas"); await pg.locator("[data-autoaval]").first().click(); await pg.waitForTimeout(1500); await foto("provas-autoavaliacao"); await pg.keyboard.press("Escape");
await aba("bancos"); await foto("bancos");
await aba("provas"); await foto("provas");
await pg.click("#btnNovaProva"); await pg.waitForTimeout(600); await foto("prova-nova");
await aba("resultados"); await foto("resultados");
await aba("notas"); await foto("notas");
for (const k of ORDEM) { if (!(await pg.locator('[data-aba="' + k + '"]').count())) continue; await aba(k); if (k === "resultados") { await pg.click("#btnCarregarRes"); await pg.waitForTimeout(1500); } await pg.waitForTimeout(700); await foto(k);
  if (k === "resultados") { await pg.evaluate(() => window.scrollTo(0, 470)); await foto("resultados-2"); }
  if (k === "notas") { await pg.click("#ntPuxar"); await pg.waitForTimeout(1200); await foto("notas-2"); await pg.keyboard.press("Escape"); } }
await aba("turmas"); await pg.click("#btnTutorial"); await foto("tutorial-menu"); await pg.click('.tut-lista [data-l="alunos-importar"]'); await pg.waitForTimeout(2500); await foto("tutorial-turmas"); await pg.keyboard.press("Escape");
await ctx.close();
if (VIDEO) {   // vídeos curtos dos processos principais (webm), com pausas para dar tempo de ler
  const gravar = async (nome, fn) => { const c = await novoCtx(true), p = await c.newPage(); await p.goto(base + "/admin.html"); await p.waitForSelector(".menu-lateral"); await p.waitForTimeout(1500); await fn(p); await p.waitForTimeout(1500); const v = p.video(); await c.close(); fs.renameSync(await v.path(), path.join(saida, nome + ".webm")); console.log("video", nome); };
  const dorme = (p, t = 1400) => p.waitForTimeout(t);
  const rodar = async (nome, fn) => { if (process.env.SO && !nome.includes(process.env.SO)) return; try { await gravar(nome, fn); } catch (e) { console.log("FALHOU", nome, e.message.split("\n")[0]); } };
  await rodar("video-turmas", async p => { await p.click('[data-aba="turmas"]'); await dorme(p); await p.click("#btnNovaTurma"); await dorme(p, 2500); await p.locator("#listaTurmas details summary").first().click(); await dorme(p, 2500); await p.locator("[data-edt]").first().click(); await dorme(p, 2500); await p.locator("#tEmails").click(); await p.keyboard.press("Control+End"); await p.keyboard.type("\nIgor Teixeira Alves", { delay: 70 }); await dorme(p, 3000); });
  await rodar("video-provas", async p => { await p.click('[data-aba="provas"]'); await dorme(p); await p.click("#btnNovaProva"); await dorme(p, 1500); await p.locator("#pTitulo").pressSequentially("Somativa 3 — SELECT", { delay: 90 }); await dorme(p); await p.locator("#pTurma").selectOption({ index: 1 }); await dorme(p, 3000); });
  await rodar("video-provas-2", async p => { await p.click('[data-aba="provas"]'); await dorme(p); await p.locator('[data-aba-turma], .abas-turma button, [role=tab]').nth(1).click().catch(() => {}); await dorme(p, 1500); await p.locator('[data-tg="liberada"]').first().click(); await dorme(p, 2500); await p.getByRole("button", { name: /Abrir somativa|Reabrir|Liberar|Confirmar|Sim/i }).last().click().catch(() => {}); await dorme(p, 3000); });
  await rodar("video-resultados", async p => { await p.click('[data-aba="resultados"]'); await dorme(p); await p.click("#btnCarregarRes"); await dorme(p, 2500); await p.evaluate(() => window.scrollTo(0, 470)); await dorme(p, 2500); await p.evaluate(() => window.scrollTo(0, 0)); await p.locator("#rAluno").pressSequentially("Ana", { delay: 120 }); await dorme(p, 2500); });
  await rodar("video-notas", async p => { await p.click('[data-aba="notas"]'); await dorme(p, 2500); await p.click("#ntPuxar"); await dorme(p, 2500); await p.locator("#notasConteudo input").first().click(); await dorme(p, 1500); await p.evaluate(() => window.scrollTo(0, 400)); await dorme(p, 2500); });
  await rodar("video-bancos", async p => { await p.click('[data-aba="bancos"]'); await dorme(p, 2000); await p.click("#btnImportarTopo"); await dorme(p, 3500); });
  await rodar("video-resultados-2", async p => { await p.click('[data-aba="resultados"]'); await dorme(p); await p.selectOption("#rProva", "p4"); await p.click("#btnCarregarRes"); await dorme(p, 2500); await p.evaluate(() => window.scrollTo(0, 420)); await dorme(p, 1500); await p.locator("[data-ver]").first().click(); await dorme(p, 3000); const q = p.locator('[id^="pt_"]').first(); await q.scrollIntoViewIfNeeded(); await dorme(p, 1500); await q.fill("2"); await dorme(p, 1200); await p.locator('[id^="cm_"]').first().pressSequentially("Muito bem explicado.", { delay: 70 }); await dorme(p, 1500); await p.locator("[data-corr]").first().click(); await dorme(p, 2000); await p.getByRole("button", { name: /^Salvar$/ }).last().click(); await dorme(p, 3000); });
  await rodar("video-provas-3", async p => { await p.click('[data-aba="provas"]'); await dorme(p, 1800); await p.locator("[data-autoaval]").first().click(); await dorme(p, 3500); await p.locator("[data-liberar]").first().click(); await dorme(p, 1500); await p.locator("#lbMotivo").pressSequentially("Fez a autoavaliação no papel com a auxiliar.", { delay: 60 }); await dorme(p, 1500); await p.getByRole("button", { name: /^Liberar$/ }).click(); await dorme(p, 3500); });
  await rodar("video-tutorial", async p => { await p.click('[data-aba="provas"]'); await dorme(p); await p.click("#btnTutorial"); await dorme(p, 3000); await p.click('.tut-lista [data-l="prova-criar"]'); for (let i = 0; i < 7; i++) { await dorme(p, 2600); await p.click("[data-prox]"); } await dorme(p, 1500); });
  fs.rmSync(path.join(saida, "_video"), { recursive: true, force: true });
}
await browser.close(); srv.close();
