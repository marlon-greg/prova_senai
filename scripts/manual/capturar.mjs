// Gera os prints (e, com --video, os vídeos) do manual a partir do painel em MODO DEMO: o Firebase é trocado por um falso
// (firebase-falso.mjs) com dados fictícios. Uso: node scripts/manual/capturar.mjs [--video]
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { MODULOS } from "./firebase-falso.mjs"; import { DADOS } from "./dados-demo.mjs";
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
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "pt-BR", ...(nomeVideo ? { recordVideo: { dir: path.join(saida, "_video"), size: { width: 1280, height: 800 } } } : {}) });
  const jwt = "x." + Buffer.from(JSON.stringify({ exp: 4102444800 })).toString("base64") + ".y";
  await ctx.addInitScript(([d, j]) => { window.__DADOS_DEMO__ = d; sessionStorage.setItem("planejamento:idtoken", JSON.stringify({ token: j, exp: 4102444800000 })); }, [DADOS, jwt]);
  await ctx.route(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+)\.js/, r => r.fulfill({ contentType: "text/javascript", body: MODULOS[r.request().url().match(/(firebase-[a-z]+)\.js/)[1]] }));
  await ctx.route(/gestao-horario[^/]*\/api\/planos\/meus/, r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ itens: ITENS }) }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.abort());
  return ctx;
}
const ctx = await novoCtx(false);
const pg = await ctx.newPage(); pg.on("pageerror", e => console.log("ERRO:", e.message)); pg.on("console", m => m.type() === "error" && console.log("console:", m.text().slice(0, 160)));
const foto = async (nome, alvo) => { await pg.waitForTimeout(500); await (alvo ? pg.locator(alvo).first() : pg).screenshot({ path: path.join(saida, nome + ".png") }); console.log("ok", nome); };
await pg.goto(base + "/admin.html"); await pg.waitForSelector(".menu-lateral", { timeout: 15000 });
await pg.click('[data-aba="turmas"]'); await pg.waitForTimeout(800);
await pg.click("#btnNovaTurma"); await pg.waitForTimeout(1500); await foto("turmas-atualizar");
await pg.locator("#listaTurmas details summary").first().click(); await foto("turmas-lista");
await pg.locator("[data-edt]").first().click(); await foto("turmas-alunos");
const aba = async a => { await pg.keyboard.press("Escape"); await pg.click('[data-aba="' + a + '"]'); await pg.waitForTimeout(900); };
await aba("bancos"); await foto("bancos");
await aba("provas"); await foto("provas");
await pg.click("#btnNovaProva"); await pg.waitForTimeout(600); await foto("prova-nova");
await aba("resultados"); await foto("resultados");
await aba("notas"); await foto("notas");
await aba("turmas"); await pg.click("#btnTutorial"); await foto("tutorial-turmas");
await ctx.close();
if (VIDEO) {   // vídeos curtos dos processos principais (webm), com pausas para dar tempo de ler
  const gravar = async (nome, fn) => { const c = await novoCtx(true), p = await c.newPage(); await p.goto(base + "/admin.html"); await p.waitForSelector(".menu-lateral"); await p.waitForTimeout(1500); await fn(p); await p.waitForTimeout(1500); const v = p.video(); await c.close(); fs.renameSync(await v.path(), path.join(saida, nome + ".webm")); console.log("video", nome); };
  const dorme = (p, t = 1400) => p.waitForTimeout(t);
  await gravar("video-turmas", async p => { await p.click('[data-aba="turmas"]'); await dorme(p); await p.click("#btnNovaTurma"); await dorme(p, 2500); await p.locator("#listaTurmas details summary").first().click(); await dorme(p, 2500); await p.locator("[data-edt]").first().click(); await dorme(p, 3500); });
  await gravar("video-prova", async p => { await p.click('[data-aba="provas"]'); await dorme(p); await p.click("#btnNovaProva"); await dorme(p, 1500); await p.locator("#pTitulo").pressSequentially("Somativa 3 — SELECT", { delay: 90 }); await dorme(p); await p.locator("#pTurma").selectOption({ index: 1 }); await dorme(p, 3000); });
  await gravar("video-tutorial", async p => { await p.click('[data-aba="turmas"]'); await dorme(p); await p.click("#btnTutorial"); for (let i = 0; i < 5; i++) { await dorme(p, 2200); await p.click("[data-prox]"); } });
  fs.rmSync(path.join(saida, "_video"), { recursive: true, force: true });
}
await browser.close(); srv.close();
