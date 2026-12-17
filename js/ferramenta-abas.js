// Casca das páginas de ferramentas: várias abas, cada uma um trabalho. Tudo fica guardado neste navegador;
// "Salvar" baixa um arquivo. Fechar uma aba com mudanças pergunta se quer salvar.
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// opcoes: { chave, tipos:[{id,nome}], montar(el, aba, onMudar) → {destruir, valorAtual?},
//           exportar(aba) → texto, importar(texto) → {tipo, valor, nome?} | null }
export function montarFerramenta({ chave, tipos, montar, exportar, importar, inicial }) {
  const $ = s => document.querySelector(s);
  const barra = $("#abas"), palco = $("#palco"), aviso = $("#salvo");
  const porTipo = id => tipos.find(t => t.id === id) || tipos[0];
  let st = null, api = null, seq = 0;
  try { st = JSON.parse(localStorage.getItem(chave)); } catch { /* guardado inválido */ }
  if (!st?.abas?.length) { st = { abas: [], ativa: "" }; const v = inicial?.(); adicionar(tipos[0].id, v || "", "", false); }
  const atual = () => st.abas.find(a => a.id === st.ativa) || st.abas[0];
  const mudou = a => !!a.valor && a.valor !== a.salvo;

  function guardar() {
    try { localStorage.setItem(chave, JSON.stringify(st)); aviso.textContent = "guardado neste navegador"; }
    catch { aviso.textContent = "sem espaço no navegador: baixe o arquivo"; }
  }
  function nomeLivre(base) { let n = 1; while (st.abas.some(a => a.nome === base + " " + n)) n++; return base + " " + n; }
  function adicionar(tipo, valor = "", nome = "", abrir = true) {
    const a = { id: "a" + Date.now().toString(36) + (++seq), tipo, nome: nome || nomeLivre(porTipo(tipo).nome), valor, salvo: valor };
    st.abas.push(a); st.ativa = a.id;
    if (abrir) { guardar(); mostrar(); }
    return a;
  }
  function desenharAbas() {
    barra.innerHTML = st.abas.map(a => `<div class="ft-aba${a.id === st.ativa ? " ativa" : ""}" data-id="${a.id}"><button type="button" class="ft-nome" role="tab" aria-selected="${a.id === st.ativa}" title="Duplo clique para dar outro nome">${mudou(a) ? '<span class="ft-ponto" title="Ainda não salvo em arquivo">●</span> ' : ""}${esc(a.nome)}</button><button type="button" class="ft-x" aria-label="Fechar ${esc(a.nome)}" title="Fechar">✕</button></div>`).join("") +
      '<button type="button" class="ft-mais" title="Nova aba" aria-label="Nova aba">+</button>';
  }
  function soltar() { api?.destruir(); api = null; palco.innerHTML = ""; }
  function mostrar() {
    soltar();
    const a = atual(); st.ativa = a.id;
    desenharAbas();
    const el = document.createElement("div"); el.className = "ft-editor"; palco.appendChild(el);
    api = montar(el, a, v => { const antes = mudou(a); a.valor = v; guardar(); if (antes !== mudou(a)) desenharAbas(); });
  }
  // lê do editor o que ainda não foi avisado (editores que calculam o valor com atraso)
  async function recolher() {
    const a = atual();
    if (api?.valorAtual) { a.valor = await api.valorAtual(); guardar(); }
    return a;
  }
  function baixar(a) {
    if (!a.valor) { aviso.textContent = "nada para salvar ainda"; return false; }
    const url = URL.createObjectURL(new Blob([exportar(a)], { type: "application/json" }));
    const l = Object.assign(document.createElement("a"), { href: url, download: (a.nome.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "trabalho") + ".json" });
    document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    a.salvo = a.valor; guardar(); desenharAbas(); aviso.textContent = "arquivo baixado";
    return true;
  }
  function janela(texto, botoes) {
    const f = document.createElement("div"); f.className = "ft-janela";
    f.innerHTML = `<div class="ft-caixa" role="dialog" aria-modal="true"><p>${texto}</p><div>${botoes.map((b, i) => `<button type="button" class="${b.classe || "leve"}" data-i="${i}">${esc(b.rotulo)}</button>`).join("")}</div></div>`;
    document.body.appendChild(f);
    f.addEventListener("click", ev => { const b = ev.target.closest("[data-i]"); if (b) { f.remove(); botoes[b.dataset.i].acao?.(); } else if (ev.target === f) f.remove(); });
    f.addEventListener("keydown", ev => { if (ev.key === "Escape") f.remove(); });
    f.querySelector("button:last-child").focus();
  }
  function remover(id) {
    const i = st.abas.findIndex(a => a.id === id), era = st.ativa === id;
    if (era) soltar();
    st.abas.splice(i, 1);
    if (!st.abas.length) return adicionar(tipos[0].id);
    if (era) st.ativa = st.abas[Math.max(0, i - 1)].id;
    guardar(); era ? mostrar() : desenharAbas();
  }
  async function fechar(id) {
    if (id === st.ativa) await recolher();
    const a = st.abas.find(x => x.id === id);
    if (!a) return;
    if (!mudou(a)) return remover(id);
    janela(`Fechar <b>${esc(a.nome)}</b>? Há mudanças que ainda não foram salvas em arquivo.`, [
      { rotulo: "Cancelar" }, { rotulo: "Fechar sem salvar", classe: "leve vermelho", acao: () => remover(id) },
      { rotulo: "Salvar e fechar", classe: "ok", acao: () => { if (baixar(a)) remover(id); } }]);
  }
  async function trocar(id) { if (id === st.ativa) return; await recolher(); st.ativa = id; guardar(); mostrar(); }
  async function nova() {
    await recolher();
    if (tipos.length === 1) return adicionar(tipos[0].id);
    janela("O que você quer abrir numa aba nova?", [...tipos.map(t => ({ rotulo: t.nome, acao: () => adicionar(t.id) })), { rotulo: "Cancelar" }]);
  }
  function renomear(id) {
    const a = st.abas.find(x => x.id === id), b = barra.querySelector(`[data-id="${id}"] .ft-nome`);
    if (!a || !b) return;
    const c = Object.assign(document.createElement("input"), { value: a.nome, className: "ft-renomear", maxLength: 40 });
    c.setAttribute("aria-label", "Nome da aba");
    b.replaceWith(c); c.focus(); c.select();
    let feito = false;
    const fim = ok => { if (feito) return; feito = true; if (ok && c.value.trim()) a.nome = c.value.trim(); guardar(); desenharAbas(); };
    c.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Enter") fim(true); if (ev.key === "Escape") fim(false); });
    c.addEventListener("blur", () => fim(true));
  }

  let ultimo = { id: "", t: 0 };
  barra.addEventListener("click", ev => {
    if (ev.target.closest(".ft-mais")) return nova();
    const id = ev.target.closest("[data-id]")?.dataset.id;
    if (!id) return;
    if (ev.target.closest(".ft-x")) return fechar(id);
    if (!ev.target.closest(".ft-nome")) return;
    const agora = Date.now(), duplo = ultimo.id === id && agora - ultimo.t < 450;
    ultimo = { id, t: agora };
    if (duplo) return renomear(id);
    trocar(id);
  });
  const salvar = async () => baixar(await recolher());
  $("#btnSalvar").addEventListener("click", salvar);
  document.addEventListener("keydown", ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") { ev.preventDefault(); salvar(); } }, true);
  $("#btnAbrir").addEventListener("click", () => $("#arquivo").click());
  $("#arquivo").addEventListener("change", async ev => {
    const f = ev.target.files?.[0]; ev.target.value = "";
    if (!f) return;
    const r = importar(await f.text());
    if (!r) return janela("Esse arquivo não é desta ferramenta.", [{ rotulo: "OK", classe: "ok" }]);
    await recolher();
    adicionar(r.tipo || tipos[0].id, r.valor, r.nome || f.name.replace(/\.json$/i, ""));
  });
  mostrar();
  return { adicionar, atual };
}

// arquivo padrão das ferramentas que não têm formato próprio
export const exportarPadrao = ferramenta => a => JSON.stringify({ ferramenta, tipo: a.tipo, nome: a.nome, valor: a.valor }, null, 1);
export const importarPadrao = (ferramenta, tipos) => texto => {
  try { const o = JSON.parse(texto); return o?.ferramenta === ferramenta && typeof o.valor === "string" && tipos.some(t => t.id === o.tipo) ? o : null; } catch { return null; }
};
