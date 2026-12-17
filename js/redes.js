// Laboratório de Redes: a tela (bancada, equipamento, configuração, terminal e missões).
// A lógica da rede está em redes-motor.js, redes-terminal.js e redes-missoes.js.
import * as M from "./redes-motor.js";
import { executar, promptDe } from "./redes-terminal.js";
import { MISSOES, missaoDe, conferir } from "./redes-missoes.js";

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = 760, A = 500, CORES_CABO = { direto: "#2f6fed", cruzado: "#e8702a", fibra: "#b23ac2", console: "#2aa7c9" };
const FEITAS = "redes:feitas";
const lerFeitas = () => { try { return JSON.parse(localStorage.getItem(FEITAS)) || []; } catch { return []; } };

// desenhos próprios, com "carinha": centro em 0,0
const rosto = (y, d) => d.ligado
  ? `<circle cx="-7" cy="${y}" r="2.4" class="rd-olho"/><circle cx="7" cy="${y}" r="2.4" class="rd-olho"/><path d="M-5 ${y + 6}q5 4 10 0" class="rd-boca"/>`
  : `<path d="M-10 ${y}h6M4 ${y}h6M-4 ${y + 8}h8" class="rd-boca"/>`;
const DESENHOS = {
  pc: d => `<rect x="-27" y="-28" width="54" height="38" rx="5" class="rd-corpo"/><rect x="-22" y="-23" width="44" height="28" rx="2" class="rd-tela"/><path d="M-6 10v8M6 10v8M-15 20h30" class="rd-traco"/>${rosto(-13, d)}`,
  notebook: d => `<rect x="-24" y="-24" width="48" height="34" rx="4" class="rd-corpo"/><rect x="-19" y="-19" width="38" height="24" rx="2" class="rd-tela"/><path d="M-32 18l7-8h50l7 8z" class="rd-corpo"/>${rosto(-10, d)}`,
  celular: d => `<rect x="-15" y="-28" width="30" height="52" rx="7" class="rd-corpo"/><rect x="-11" y="-21" width="22" height="36" rx="2" class="rd-tela"/><circle cx="0" cy="19" r="2" class="rd-olho"/>${rosto(-7, d)}`,
  impressora: d => `<rect x="-17" y="-28" width="34" height="14" class="rd-tela"/><rect x="-28" y="-15" width="56" height="28" rx="5" class="rd-corpo"/><rect x="-18" y="8" width="36" height="14" class="rd-tela"/>${rosto(-5, d)}`,
  servidor: d => `<rect x="-20" y="-30" width="40" height="54" rx="4" class="rd-corpo"/><path d="M-14 -22h28M-14 -15h28" class="rd-traco"/><rect x="-14" y="-8" width="28" height="24" rx="3" class="rd-tela"/>${rosto(1, d)}`,
  switch: d => `<rect x="-36" y="-16" width="72" height="32" rx="6" class="rd-corpo"/><path d="M-27 6h6v5h-6zM-15 6h6v5h-6zM-3 6h6v5h-6zM9 6h6v5h-6zM21 6h6v5h-6z" class="rd-tela"/>${rosto(-6, d)}`,
  roteador: d => `<ellipse cx="0" cy="0" rx="32" ry="22" class="rd-corpo"/><path d="M-24 -4h12l-4-4M24 -4h-12l4-4" class="rd-traco"/>${rosto(2, d)}`,
  ap: d => `<path d="M-18 -8v-18M18 -8v-18" class="rd-traco"/><rect x="-30" y="-8" width="60" height="26" rx="8" class="rd-corpo"/>${rosto(2, d)}`,
  internet: d => `<path d="M-24 16a14 14 0 0 1-2-28 20 20 0 0 1 36-8 16 16 0 0 1 16 24 12 12 0 0 1-4 12z" class="rd-corpo"/>${rosto(-4, d)}`
};

export function montarRedes(el, { valor = "", onMudar = () => {} } = {}) {
  const rede = M.lerRede(valor);
  let sel = null, caboSel = null, ferramenta = null, origem = null, aba = "hw", painelMissoes = !rede.dev.length;
  const sessoes = new Map(), timers = new Set();
  el.innerHTML = `<div class="rd">
    <div class="rd-barra">
      <div class="rd-grupo" data-g="pecas"><b>Aparelhos</b>${Object.entries(M.TIPOS).map(([k, t]) => `<button type="button" data-novo="${k}" title="Colocar ${t.nome} na bancada"><svg viewBox="-40 -34 80 62" aria-hidden="true">${DESENHOS[k]({ ligado: true })}</svg><span>${t.nome.replace(" (AP)", "")}</span></button>`).join("")}</div>
      <div class="rd-grupo" data-g="cabos"><b>Cabos</b>${Object.entries(M.CABOS).map(([k, c]) => `<button type="button" data-cabo="${k}" aria-pressed="false" title="${esc(c.dica)}"><i style="background:${CORES_CABO[k]}"></i><span>${c.nome}</span></button>`).join("")}</div>
      <button type="button" class="rd-missoes-bt" data-missoes>🎯 Missões</button>
    </div>
    <div class="rd-meio">
      <div class="rd-missao" hidden></div>
      <div class="rd-palco">
        <div class="rd-aviso" role="status" aria-live="polite"></div>
        <svg class="rd-svg" viewBox="0 0 ${L} ${A}" role="application" aria-label="Bancada de rede"><g class="rd-alcances"></g><g class="rd-cabos"></g><g class="rd-aparelhos"></g><g class="rd-pacotes"></g></svg>
      </div>
      <aside class="rd-painel" aria-label="Aparelho escolhido"></aside>
    </div>
    <div class="rd-flutua" hidden></div>
  </div>`;
  const q = s => el.querySelector(s);
  const svg = q(".rd-svg"), painel = q(".rd-painel"), flutua = q(".rd-flutua"), avisoEl = q(".rd-aviso"), cartao = q(".rd-missao");
  const dev = () => sel && M.aparelho(rede, sel);
  let avisoT;
  const DICA_INICIAL = "Arraste os aparelhos. Escolha um cabo e clique em dois aparelhos para ligar. Clique num aparelho para abrir.";
  function avisar(t, tipo = "") {
    avisoEl.textContent = t; avisoEl.dataset.tipo = tipo;
    clearTimeout(avisoT);
    if (tipo) avisoT = setTimeout(() => { avisoEl.textContent = DICA_INICIAL; avisoEl.dataset.tipo = ""; }, 6000);
  }
  function mudou() { onMudar(JSON.stringify(rede)); desenhar(); missao(); }

  /* ---------- bancada ---------- */
  function desenhar() {
    q(".rd-alcances").innerHTML = rede.dev.filter(d => d.tipo === "ap" && d.ligado).map(d => `<circle cx="${d.x}" cy="${d.y}" r="${M.ALCANCE_WIFI}" class="rd-alcance${d.id === sel ? " forte" : ""}"/>`).join("");
    let fios = rede.lig.map((l, i) => {
      const a = M.aparelho(rede, l.a[0]), b = M.aparelho(rede, l.b[0]), e = M.estadoCabo(rede, l);
      const led = (de, para) => { const d = Math.hypot(para.x - de.x, para.y - de.y) || 1, k = Math.min(46, d / 2) / d; return `<circle cx="${de.x + (para.x - de.x) * k}" cy="${de.y + (para.y - de.y) * k}" r="4.5" class="rd-led ${e.ok ? "ok" : "ruim"}"/>`; };
      return `<g data-lig="${i}" class="${caboSel === i ? "sel" : ""}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="rd-pega"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="rd-fio ${l.cabo}" stroke="${CORES_CABO[l.cabo]}"/>${l.cabo === "console" ? "" : led(a, b) + led(b, a)}</g>`;
    }).join("");
    for (const d of rede.dev) for (const p of M.portasDe(d).filter(x => x.startsWith("wifi"))) { const a = M.apDoCliente(rede, d, p); if (a) fios += `<line x1="${d.x}" y1="${d.y}" x2="${a.x}" y2="${a.y}" class="rd-ar"/>`; }
    q(".rd-cabos").innerHTML = fios;
    q(".rd-aparelhos").innerHTML = rede.dev.map(d => {
      const ip = M.interfacesIp(d).filter(i => !i.apipa).map(i => i.ip).slice(0, 2).join(" · ");
      return `<g data-dev="${d.id}" transform="translate(${d.x} ${d.y})" class="rd-dev rd-${d.tipo}${d.id === sel ? " sel" : ""}${d.ligado ? "" : " off"}${origem?.id === d.id ? " origem" : ""}" tabindex="0" role="button" aria-label="${esc(d.nome)}">
        <rect x="-40" y="-36" width="80" height="62" rx="12" class="rd-halo"/>${DESENHOS[d.tipo](d)}
        <text y="38" class="rd-nome">${esc(d.nome)}</text>${ip ? `<text y="50" class="rd-ip">${ip}</text>` : ""}</g>`;
    }).join("") + (rede.dev.length ? "" : `<text x="${L / 2}" y="${A / 2}" class="rd-vazio">Bancada vazia: escolha um aparelho acima ou uma missão 🎯</text>`);
  }
  const ponto = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
  let arrasto = null;
  svg.addEventListener("pointerdown", ev => {
    fecharFlutua();
    const g = ev.target.closest("[data-dev]"), l = ev.target.closest("[data-lig]");
    if (g) {
      const d = M.aparelho(rede, g.dataset.dev), p = ponto(ev);
      arrasto = { d, dx: d.x - p.x, dy: d.y - p.y, x0: ev.clientX, y0: ev.clientY, moveu: false };
      svg.setPointerCapture(ev.pointerId); ev.preventDefault();
    } else if (l) { caboSel = +l.dataset.lig; sel = null; desenhar(); abrirPainel(); }
    else { sel = null; caboSel = null; origem = null; desenhar(); abrirPainel(); }
  });
  svg.addEventListener("pointermove", ev => {
    if (!arrasto) return;
    if (!arrasto.moveu && Math.hypot(ev.clientX - arrasto.x0, ev.clientY - arrasto.y0) < 6) return;
    const p = ponto(ev); arrasto.moveu = true;
    arrasto.d.x = Math.round(Math.max(40, Math.min(L - 40, p.x + arrasto.dx)));
    arrasto.d.y = Math.round(Math.max(36, Math.min(A - 54, p.y + arrasto.dy)));
    desenhar();
  });
  const soltar = () => {
    if (!arrasto) return;
    const { d, moveu } = arrasto; arrasto = null;
    if (moveu) return mudou();
    escolher(d, d.x, d.y);
  };
  svg.addEventListener("pointerup", soltar);
  svg.addEventListener("pointercancel", () => { arrasto = null; });
  svg.addEventListener("keydown", ev => {
    const g = ev.target.closest("[data-dev]");
    if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); escolher(M.aparelho(rede, g.dataset.dev)); }
  });
  function escolher(d) {
    if (ferramenta) return escolherPorta(d);
    sel = d.id; caboSel = null; desenhar(); abrirPainel();
  }

  /* ---------- ligar cabos ---------- */
  function usarCabo(c) {
    ferramenta = ferramenta === c ? null : c; origem = null;
    el.querySelectorAll("[data-cabo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cabo === ferramenta));
    fecharFlutua(); desenhar();
    avisar(ferramenta ? `${M.CABOS[ferramenta].nome}: clique no primeiro aparelho. ${M.CABOS[ferramenta].dica}` : DICA_INICIAL);
  }
  function escolherPorta(d) {
    if (origem?.id === d.id) return avisar("Escolha outro aparelho para a outra ponta.", "erro");
    const portas = M.portasDe(d).filter(p => !M.ehSemFio(p) && (ferramenta === "console" ? !M.ehDados(p) : M.ehDados(p)));
    if (!portas.length) return avisar(`${d.nome} não tem porta para esse cabo.`, "erro");
    const r = svg.getBoundingClientRect(), pai = q(".rd").getBoundingClientRect(), pt = new DOMPoint(d.x, d.y).matrixTransform(svg.getScreenCTM());
    flutua.innerHTML = `<b>${esc(d.nome)}: qual porta?</b>` + portas.map(p => `<button type="button" data-porta="${p}" ${M.portaLivre(rede, d.id, p) ? "" : "disabled"}>${p}</button>`).join("");
    flutua.hidden = false;
    flutua.style.left = Math.max(8, Math.min(pt.x - pai.left - 80, pai.width - flutua.offsetWidth - 8)) + "px";
    flutua.style.top = Math.max(8, Math.min(pt.y - r.top + (r.top - pai.top) + 24, pai.height - flutua.offsetHeight - 8)) + "px";
    flutua.onclick = ev => {
      const b = ev.target.closest("[data-porta]");
      if (!b) return;
      fecharFlutua(); ligarPonta(d, b.dataset.porta);
    };
    flutua.querySelector("button:not(:disabled)")?.focus();
  }
  function ligarPonta(d, porta) {
    if (!origem) { origem = { id: d.id, porta }; desenhar(); return avisar(`Uma ponta em ${d.nome} (${porta}). Agora clique no outro aparelho.`); }
    const r = M.conectar(rede, [origem.id, origem.porta], [d.id, porta], ferramenta);
    if (r.erro) { origem = null; desenhar(); return avisar(r.erro, "erro"); }
    const e = M.estadoCabo(rede, rede.lig.at(-1));
    origem = null; usarCabo(ferramenta); mudou(); abrirPainel();
    avisar(e.ok ? "Ligado! Luz verde. 🟢" : "Cabo colocado, mas sem sinal: " + e.motivo + ". 🔴", e.ok ? "ok" : "erro");
  }
  function fecharFlutua() { flutua.hidden = true; flutua.onclick = null; }

  /* ---------- painel do aparelho ---------- */
  function abrirPainel() {
    painel.classList.toggle("aberto", !!(dev() || rede.lig[caboSel]));
    const d = dev();
    if (!d) {
      const l = rede.lig[caboSel];
      if (l) {
        const e = M.estadoCabo(rede, l), nome = x => `${esc(M.aparelho(rede, x[0]).nome)} (${x[1]})`;
        painel.innerHTML = `<header><h2>${M.CABOS[l.cabo].nome}</h2><button type="button" data-fechar aria-label="Fechar">×</button></header>
          <div class="rd-conteudo"><p>${nome(l.a)} ↔ ${nome(l.b)}</p><p class="rd-estado ${e.ok ? "ok" : "ruim"}">${e.ok ? "🟢 Com sinal" : "🔴 Sem sinal: " + esc(e.motivo)}</p><p>${esc(M.CABOS[l.cabo].dica)}</p><button type="button" class="rd-perigo" data-tirar-cabo="${caboSel}">Tirar o cabo</button></div>`;
      } else painel.innerHTML = `<div class="rd-conteudo rd-ajuda"><h2>Como funciona</h2><ol><li>Coloque os aparelhos na bancada.</li><li>Escolha um cabo e ligue as portas.</li><li>Configure os endereços.</li><li>Teste no terminal com <code>ping</code> e veja o pacote viajar.</li></ol></div>`;
      return;
    }
    const abas = [["hw", "Equipamento"], ["cfg", "Configurar"], ...(d.tipo === "internet" ? [] : M.TIPOS[d.tipo].l2 && d.tipo === "ap" ? [] : d.tipo === "impressora" ? [] : [["term", "Terminal"]])];
    if (!abas.some(a => a[0] === aba)) aba = "hw";
    painel.innerHTML = `<header><h2>${esc(d.nome)} <small>${M.TIPOS[d.tipo].nome}</small></h2><button type="button" data-fechar aria-label="Fechar">×</button></header>
      <nav role="tablist">${abas.map(([k, n]) => `<button type="button" role="tab" data-aba-rd="${k}" aria-selected="${k === aba}">${n}</button>`).join("")}</nav>
      <div class="rd-conteudo"></div>`;
    ({ hw: pHardware, cfg: pConfig, term: pTerminal })[aba](d, painel.querySelector(".rd-conteudo"));
  }
  function pHardware(d, c) {
    const T = M.TIPOS[d.tipo];
    const porta = p => {
      const l = rede.lig.find(x => (x.a[0] === d.id && x.a[1] === p) || (x.b[0] === d.id && x.b[1] === p));
      const sem = M.ehSemFio(p), ligado = sem ? (p === "radio" ? d.ligado : !!M.apDoCliente(rede, d, p)) : !!l && M.estadoCabo(rede, l).ok;
      return `<span class="rd-porta${l || (sem && ligado) ? " usada" : ""}"><i class="${ligado ? "ok" : l ? "ruim" : ""}"></i>${sem ? "📶" : M.ehDados(p) ? "▭" : "⌨"} ${p}</span>`;
    };
    c.innerHTML = `<div class="rd-gabinete${d.ligado ? "" : " off"}"><button type="button" class="rd-energia" data-energia aria-pressed="${d.ligado}" title="Ligar ou desligar">⏻ ${d.ligado ? "Ligado" : "Desligado"}</button><div class="rd-portas">${M.portasDe(d).map(porta).join("")}</div></div>
      ${T.slots ? `<h3>Placas e módulos</h3>${d.mods.map((m, i) => `<div class="rd-slot"><span>Encaixe ${i + 1}</span><select data-slot="${i}" ${d.ligado ? "disabled" : ""} aria-label="Encaixe ${i + 1}"><option value="">vazio</option>${Object.entries(M.MODULOS).filter(([, x]) => x.serve.includes(d.tipo)).map(([k, x]) => `<option value="${k}" ${m === k ? "selected" : ""}>${x.nome}</option>`).join("")}</select></div>`).join("")}
      <p class="rd-nota">${d.ligado ? "⚠️ Desligue o aparelho antes de abrir e trocar placas." : "Escolha a placa, encaixe e ligue de novo."}</p>` : ""}
      <button type="button" class="rd-perigo" data-apagar>Remover da bancada</button>`;
  }
  const campo = (rotulo, k, v, extra = "") => `<label>${rotulo}<input data-k="${k}" value="${esc(v || "")}" autocomplete="off" spellcheck="false" ${extra}></label>`;
  const marca = (rotulo, k, v) => `<label class="rd-marca"><input type="checkbox" data-k="${k}" ${v ? "checked" : ""}> ${rotulo}</label>`;
  function pConfig(d, c) {
    let h = d.tipo === "internet" ? "" : campo("Nome", "nome", d.nome, 'maxlength="15"');
    if (d.tipo === "internet") h = `<p>Este é o provedor. Ele usa <b>${M.NUVEM.ip}</b> (máscara ${M.NUVEM.mask}), responde DNS em <b>${M.NUVEM.publico}</b> e tem o site <b>${M.NUVEM.site}</b>.</p>`;
    else if (d.tipo === "switch") h += `<p>O switch se configura pelo <b>Terminal</b> (VLANs e portas). Ligado de fábrica, já funciona: todas as portas na VLAN 1.</p>`;
    else if (d.tipo === "roteador") h += `<p>Configure pelo <b>Terminal</b>, como num roteador de verdade:</p><pre>enable\nconfigure terminal\ninterface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown</pre>`;
    else if (d.tipo === "ap") h += campo("Nome da rede (SSID)", "ssid", d.cfg.ssid) + campo("Senha (vazio = rede aberta)", "senha", d.cfg.senha);
    else {
      for (const p of M.portasDe(d).filter(M.ehDados)) {
        const i = M.iface(d, p), k = M.configIp(d, p);
        h += `<fieldset><legend>${p}</legend>${p.startsWith("wifi") ? campo("Rede Wi-Fi (SSID)", p + ".ssid", i.ssid) + campo("Senha", p + ".senha", i.senha) : ""}
          ${marca("Receber IP automaticamente (DHCP)", p + ".dhcp", i.dhcp)}
          ${i.dhcp ? `<p class="rd-nota">${k?.apipa ? "Sem resposta do DHCP: endereço automático " + k.ip : "Recebido: <b>" + k.ip + "</b> / " + k.mask + " de " + esc(i.lease.de)}</p><button type="button" data-renovar="${p}">Pedir IP de novo</button>`
            : campo("Endereço IP", p + ".ip", i.ip, 'inputmode="decimal" placeholder="192.168.0.1"') + campo("Máscara", p + ".mask", i.mask, 'inputmode="decimal" placeholder="255.255.255.0"')}</fieldset>`;
      }
      h += campo("Gateway padrão", "gw", d.cfg.gw, 'inputmode="decimal"') + campo("Servidor DNS", "dns", d.cfg.dns, 'inputmode="decimal"');
      if (d.tipo === "servidor") {
        const { dhcp: k, dns, web } = d.cfg;
        h += `<fieldset><legend>Serviço DHCP</legend>${marca("Ligado", "dhcp.ativo", k.ativo)}${campo("Do IP", "dhcp.inicio", k.inicio)}${campo("Até o IP", "dhcp.fim", k.fim)}${campo("Máscara", "dhcp.mask", k.mask)}${campo("Gateway entregue", "dhcp.gw", k.gw)}${campo("DNS entregue", "dhcp.dns", k.dns)}</fieldset>
          <fieldset><legend>Serviço DNS</legend>${marca("Ligado", "dns.ativo", dns.ativo)}${dns.registros.map((r, i) => `<div class="rd-reg"><span>${esc(r.nome)} → ${esc(r.ip)}</span><button type="button" data-tira-dns="${i}" aria-label="Apagar">×</button></div>`).join("")}
            <div class="rd-reg"><input data-dns-nome placeholder="escola.com" aria-label="Nome"><input data-dns-ip placeholder="192.168.1.2" aria-label="IP"><button type="button" data-mais-dns>+</button></div></fieldset>
          <fieldset><legend>Página web</legend>${marca("Ligada", "web.ativo", web.ativo)}${campo("Texto da página", "web.texto", web.texto)}</fieldset>`;
      }
    }
    c.innerHTML = h;
  }
  function aplicar(d, k, v) {
    if (k === "nome") {
      const n = v.trim();
      if (!/^[\w-]{1,15}$/.test(n) || rede.dev.some(x => x !== d && x.nome.toLowerCase() === n.toLowerCase())) return avisar("Nome sem espaços, até 15 letras e sem repetir.", "erro");
      d.nome = n;
    } else if (["gw", "dns", "ssid", "senha"].includes(k)) d.cfg[k] = v;
    else {
      const [a, b] = k.split(".");
      if (["dhcp", "dns", "web"].includes(a)) d.cfg[a][b] = v;
      else if (b === "dhcp") {
        if (v) { const r = M.pedirIp(rede, d, a); avisar(r.ok ? `${d.nome} recebeu ${r.lease.ip} 🎁` : r.erro, r.ok ? "ok" : "erro"); if (r.ok) animar([{ caminho: r.caminho, ok: true }]); }
        else { delete M.iface(d, a).dhcp; delete M.iface(d, a).lease; }
      } else M.iface(d, a)[b] = v;
    }
    const s = String(v);
    if (s && /(^|\.)(ip|gw|inicio|fim)$|^dns$|dhcp\.(gw|dns)$/.test(k) && M.ipNum(s) == null) avisar(`"${s}" não é um endereço IP válido (quatro números de 0 a 255).`, "erro");
    if (s && /mask$/.test(k) && !M.maskOk(s)) avisar(`"${s}" não é uma máscara válida.`, "erro");
    mudou();
  }
  function pTerminal(d, c) {
    let s = sessoes.get(d.id);
    if (!s) sessoes.set(d.id, s = { linhas: [M.TIPOS[d.tipo].cli ? `${d.nome}: linha de comando. Digite ? para ver os comandos.` : "Terminal. Digite help para ver os comandos."], hist: [], h: 0 });
    c.innerHTML = `<div class="rd-term"><pre></pre><form><label><span></span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Comando"></label></form></div>`;
    const pre = c.querySelector("pre"), inp = c.querySelector("input"), pr = c.querySelector("label span");
    const pinta = () => { pre.textContent = s.linhas.join("\n"); pr.textContent = promptDe(d, s); pre.scrollTop = pre.scrollHeight; };
    c.querySelector("form").onsubmit = ev => {
      ev.preventDefault();
      const t = inp.value; inp.value = "";
      const antes = promptDe(d, s), r = executar(rede, d, s, t);
      if (t.trim()) { s.hist.push(t); s.h = s.hist.length; }
      if (r.limpar) s.linhas = []; else s.linhas.push(antes + " " + t, ...r.linhas);
      s.linhas = s.linhas.slice(-200);
      pinta();
      if (r.animar?.length) animar(r.animar);
      if (r.mudou) { mudou(); painel.querySelector("h2").firstChild.textContent = d.nome + " "; pr.textContent = promptDe(d, s); }
      else missao();
    };
    inp.onkeydown = ev => {
      if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
      ev.preventDefault(); s.h = Math.max(0, Math.min(s.hist.length, s.h + (ev.key === "ArrowUp" ? -1 : 1))); inp.value = s.hist[s.h] || "";
    };
    c.onclick = () => { if (!String(getSelection())) inp.focus({ preventScroll: true }); };
    pinta();
    if (matchMedia("(pointer:fine)").matches) inp.focus({ preventScroll: true });
  }
  painel.addEventListener("click", ev => {
    const d = dev(), b = ev.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-fechar")) { sel = null; caboSel = null; desenhar(); return abrirPainel(); }
    if (b.dataset.tirarCabo != null) { M.desconectar(rede, +b.dataset.tirarCabo); caboSel = null; mudou(); return abrirPainel(); }
    if (b.dataset.abaRd) { aba = b.dataset.abaRd; return abrirPainel(); }
    if (!d) return;
    if (b.hasAttribute("data-energia")) { d.ligado = !d.ligado; mudou(); return abrirPainel(); }
    if (b.hasAttribute("data-apagar")) { M.removerAparelho(rede, d.id); sessoes.delete(d.id); sel = null; mudou(); return abrirPainel(); }
    if (b.dataset.renovar) { aplicar(d, b.dataset.renovar + ".dhcp", true); return abrirPainel(); }
    if (b.hasAttribute("data-mais-dns")) {
      const nome = painel.querySelector("[data-dns-nome]").value.trim(), ip = painel.querySelector("[data-dns-ip]").value.trim();
      if (!nome || M.ipNum(ip) == null) return avisar("Informe o nome e um IP válido.", "erro");
      d.cfg.dns.registros.push({ nome, ip }); mudou(); return abrirPainel();
    }
    if (b.dataset.tiraDns != null) { d.cfg.dns.registros.splice(+b.dataset.tiraDns, 1); mudou(); return abrirPainel(); }
  });
  painel.addEventListener("change", ev => {
    const d = dev(), t = ev.target;
    if (!d) return;
    if (t.dataset.slot != null) {
      const antes = M.portasDe(d);
      d.mods[+t.dataset.slot] = t.value;
      const depois = M.portasDe(d), sumiram = antes.filter(p => !depois.includes(p));
      rede.lig = rede.lig.filter(l => !((l.a[0] === d.id && sumiram.includes(l.a[1])) || (l.b[0] === d.id && sumiram.includes(l.b[1]))));
      mudou(); return abrirPainel();
    }
    if (!t.dataset.k) return;
    aplicar(d, t.dataset.k, t.type === "checkbox" ? t.checked : t.value.trim());
    if (t.type === "checkbox") abrirPainel();
  });

  /* ---------- pacote viajando ---------- */
  function animar(lista) {
    const g = q(".rd-pacotes");
    lista.slice(0, 4).forEach((a, n) => {
      const pts = a.caminho.map(id => M.aparelho(rede, id)).filter(Boolean);
      if (pts.length < 2) return;
      const trajeto = a.ok ? [...pts, ...pts.slice(0, -1).reverse()] : pts;
      const e = document.createElementNS("http://www.w3.org/2000/svg", "g");
      e.setAttribute("class", "rd-pacote"); e.innerHTML = `<circle r="13"/><text y="5">✉️</text>`;
      g.appendChild(e);
      const quadros = trajeto.map(p => ({ transform: `translate(${p.x}px, ${p.y}px)` }));
      const an = e.animate(quadros, { duration: 420 * (trajeto.length - 1), delay: n * 250, fill: "both", easing: "linear" });
      an.onfinish = () => {
        e.querySelector("text").textContent = a.ok ? "✅" : "💥"; e.classList.add(a.ok ? "ok" : "ruim");
        const t = setTimeout(() => { e.remove(); timers.delete(t); }, 900); timers.add(t);
      };
    });
  }

  /* ---------- missões ---------- */
  function missao() {
    const m = missaoDe(rede.missao);
    if (painelMissoes) {
      const feitas = lerFeitas();
      cartao.hidden = false; cartao.className = "rd-missao lista";
      cartao.innerHTML = `<header><b>🎯 Missões</b><span>${feitas.length}/${MISSOES.length} concluídas</span><button type="button" data-fecha-missoes aria-label="Fechar">×</button></header>
        <div>${MISSOES.map(x => `<button type="button" data-missao="${x.id}" class="${feitas.includes(x.id) ? "feita" : ""}"><em>${x.icone}</em><span><b>${x.nome}</b><small>${"★".repeat(x.nivel)}${"☆".repeat(3 - x.nivel)}${feitas.includes(x.id) ? " · concluída ✔" : ""}</small></span></button>`).join("")}
        <button type="button" data-livre><em>🧪</em><span><b>Bancada livre</b><small>monte o que quiser</small></span></button></div>`;
      return;
    }
    cartao.hidden = !m;
    if (!m) return;
    const obj = conferir(rede, m.id), tudo = obj.every(o => o.feito), feitas = lerFeitas(), recolhida = cartao.classList.contains("recolhida");
    cartao.className = "rd-missao" + (tudo ? " venceu" : "") + (recolhida && !tudo ? " recolhida" : "");
    cartao.innerHTML = `<header><b>${m.icone} ${m.nome}</b><span>${obj.filter(o => o.feito).length}/${obj.length}</span><button type="button" data-recolhe aria-label="Mostrar ou esconder">▾</button></header>
      <div><p>${m.historia}</p><ul>${obj.map(o => `<li class="${o.feito ? "ok" : ""}">${o.feito ? "✅" : "⬜"} ${o.texto}</li>`).join("")}</ul>
      ${tudo ? `<p class="rd-vitoria">🏆 Missão cumprida!</p><button type="button" data-missoes>Próxima missão</button>` : `<details><summary>💡 Dica</summary><p>${m.dica}</p></details>`}</div>`;
    if (tudo && !feitas.includes(m.id)) { try { localStorage.setItem(FEITAS, JSON.stringify([...feitas, m.id])); } catch { /* sem espaço */ } festa(); }
  }
  function festa() {
    const palco = q(".rd-palco");
    for (let i = 0; i < 60; i++) {
      const c = document.createElement("i"); c.className = "rd-confete";
      c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${i * 47 % 360} 85% 55%);animation-delay:${Math.random() * .6}s`;
      palco.appendChild(c);
      const t = setTimeout(() => { c.remove(); timers.delete(t); }, 2600); timers.add(t);
    }
  }
  function carregar(id) {
    const nova = id ? missaoDe(id).montar() : M.novaRede();
    rede.dev = nova.dev; rede.lig = nova.lig; rede.missao = id || "";
    painelMissoes = false; sel = null; caboSel = null; origem = null; sessoes.clear(); cartao.classList.remove("recolhida");
    mudou(); abrirPainel();
  }
  cartao.addEventListener("click", ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-recolhe")) return cartao.classList.toggle("recolhida");
    if (b.hasAttribute("data-fecha-missoes")) { painelMissoes = false; return missao(); }
    if (b.hasAttribute("data-missoes")) { painelMissoes = true; return missao(); }
    const id = b.dataset.missao;
    if (id == null && !b.hasAttribute("data-livre")) return;
    if (rede.dev.length && !b.dataset.certeza) { b.dataset.certeza = "1"; b.querySelector("small").textContent = "clique de novo: a bancada atual será trocada"; return; }
    carregar(id);
  });
  q(".rd-barra").addEventListener("click", ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.novo) {
      const n = rede.dev.length, d = M.novoAparelho(rede, b.dataset.novo, 110 + (n % 6) * 108, 90 + (Math.floor(n / 6) % 4) * 100);
      painelMissoes = false; sel = d.id; caboSel = null; mudou(); abrirPainel();
    } else if (b.dataset.cabo) usarCabo(b.dataset.cabo);
    else if (b.hasAttribute("data-missoes")) { painelMissoes = !painelMissoes; missao(); }
  });
  function tecla(ev) {
    if (!el.isConnected || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    if (ev.key === "Escape") { fecharFlutua(); if (ferramenta) usarCabo(ferramenta); }
    if (ev.key === "Delete" && dev()) { M.removerAparelho(rede, sel); sel = null; mudou(); abrirPainel(); }
    else if (ev.key === "Delete" && rede.lig[caboSel]) { M.desconectar(rede, caboSel); caboSel = null; mudou(); abrirPainel(); }
  }
  document.addEventListener("keydown", tecla);

  avisar(DICA_INICIAL); desenhar(); abrirPainel(); missao();
  return { destruir() { document.removeEventListener("keydown", tecla); timers.forEach(clearTimeout); clearTimeout(avisoT); el.innerHTML = ""; } };
}
