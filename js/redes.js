// Laboratório de Redes: a tela (bancada, equipamento, configuração, terminal e atividades guiadas).
// Usada nas Ferramentas (treino) e dentro da prova (questão do tipo diagrama "rede").
// Lógica: redes-motor.js, redes-terminal.js, redes-iot.js, redes-verificar.js. Desenhos: redes-icones.js. Janelas: redes-desktop.js.
import * as M from "./redes-motor.js";
import { executar, promptDe } from "./redes-terminal.js";
import { aplicarRegras, registroDe } from "./redes-iot.js";
import { GUIAS, guiaDe } from "./redes-guias.js";
import { avaliar, verificar, sugerir, textoVerificacao } from "./redes-verificar.js";
import { desenho, amostra, DEFS } from "./redes-icones.js";
import { abrirDesktop, esc } from "./redes-desktop.js";

const L = 800, A = 520, CORES_CABO = { direto: "#2f6fed", cruzado: "#e8702a", fibra: "#b23ac2", console: "#2aa7c9" };
const CATEGORIAS = [["Computadores", ["pc", "notebook", "celular", "servidor", "impressora"]], ["Rede", ["switch", "roteador", "ap", "internet"]],
  ["IoT", ["lampada", "ventilador", "porta", "sirene", "irrigador", "sensor_temp", "sensor_mov", "sensor_fumaca"]]];
const CURTO = { pc: "Computador", ap: "Wi-Fi", sensor_temp: "Temperatura", sensor_mov: "Presença", sensor_fumaca: "Fumaça" };
if (!document.querySelector("link[data-redes]")) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("../css/redes.css?v=2", import.meta.url).href; l.dataset.redes = ""; document.head.appendChild(l);
}

// opcoes: { valor, inicial (rede de partida, na prova), prova, somenteLeitura, onMudar(json) }
export function montarRedes(el, { valor = "", inicial = "", prova = false, somenteLeitura = false, onMudar = () => {} } = {}) {
  const rede = M.lerRede(valor || inicial);
  const ro = somenteLeitura;
  let sel = null, caboSel = null, ferramenta = null, origem = null, aba = "hw", categoria = 0, guias = false, rotulos = true;
  const sessoes = new Map(), timers = new Set();
  el.innerHTML = `<div class="rd${ro ? " leitura" : ""}">
    <div class="rd-barra">
      <div class="rd-cats" role="tablist" aria-label="Categorias">${CATEGORIAS.map(([n], i) => `<button type="button" role="tab" data-cat="${i}" aria-selected="${!i}">${n}</button>`).join("")}</div>
      <div class="rd-grupo" data-g="pecas"></div>
      <div class="rd-grupo" data-g="cabos">${Object.entries(M.CABOS).map(([k, c]) => `<button type="button" data-cabo="${k}" aria-pressed="false" title="${esc(c.dica)}"><i class="${k}" style="color:${CORES_CABO[k]}"></i><span>${c.nome}</span></button>`).join("")}</div>
      <div class="rd-acoes">
        <button type="button" data-rotulos aria-pressed="true" title="Mostrar o nome das portas nos cabos">Portas</button>
        ${prova ? '<button type="button" data-reiniciar title="Voltar à rede do começo da questão">Recomeçar</button>' : '<button type="button" class="rd-guias-bt" data-guias>📘 Atividades</button>'}
      </div>
    </div>
    <div class="rd-meio">
      <aside class="rd-guia" hidden aria-label="Atividades sugeridas"></aside>
      <div class="rd-palco">
        <div class="rd-aviso" role="status" aria-live="polite"></div>
        <svg class="rd-svg" viewBox="0 0 ${L} ${A}" role="application" aria-label="Bancada de rede">${DEFS}<g class="rd-alcances"></g><g class="rd-cabos"></g><g class="rd-aparelhos"></g><g class="rd-pacotes"></g></svg>
      </div>
      <aside class="rd-painel" aria-label="Aparelho escolhido"></aside>
    </div>
    <div class="rd-flutua" hidden></div>
  </div>`;
  const q = s => el.querySelector(s);
  const raiz = q(".rd"), svg = q(".rd-svg"), painel = q(".rd-painel"), flutua = q(".rd-flutua"), avisoEl = q(".rd-aviso"), guia = q(".rd-guia");
  const dev = () => sel && M.aparelho(rede, sel);
  let avisoT;
  const DICA_INICIAL = ro ? "Somente leitura: clique num aparelho para ver como ficou." : "Arraste os aparelhos. Escolha um cabo e clique em dois aparelhos para ligar. Dois cliques num computador abrem a área de trabalho.";
  function avisar(t, tipo = "") {
    avisoEl.textContent = t; avisoEl.dataset.tipo = tipo;
    clearTimeout(avisoT);
    if (tipo) avisoT = setTimeout(() => { avisoEl.textContent = DICA_INICIAL; avisoEl.dataset.tipo = ""; }, 6000);
  }
  const gravar = () => { if (!ro) onMudar(JSON.stringify(rede)); };
  function mudou() { aplicarRegras(rede); gravar(); desenhar(); pintarGuia(); }

  function pintarPecas() {
    q('[data-g="pecas"]').innerHTML = CATEGORIAS[categoria][1].map(k => `<button type="button" data-novo="${k}" title="Colocar ${M.TIPOS[k].nome} na bancada">${amostra(k)}<span>${CURTO[k] || M.TIPOS[k].nome}</span></button>`).join("");
  }

  /* ---------- bancada ---------- */
  function desenhar() {
    q(".rd-alcances").innerHTML = rede.dev.filter(d => d.tipo === "ap" && d.ligado).map(d => { const r = M.alcanceDe(d); return `<g class="${d.id === sel ? "forte" : ""}">${[1, .66, .33].map(k => `<circle cx="${d.x}" cy="${d.y}" r="${r * k}" class="rd-alcance"/>`).join("")}<text x="${d.x}" y="${Math.max(12, d.y - r + 14)}" class="rd-alcance-nome">${esc(d.cfg.ssid)} · ${d.cfg.banda} GHz</text></g>`; }).join("");
    let fios = rede.lig.map((l, i) => {
      const a = M.aparelho(rede, l.a[0]), b = M.aparelho(rede, l.b[0]), e = M.estadoCabo(rede, l);
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ponta = (de, para, porta) => {
        const k = Math.min(52, dist / 2.4) / dist, x = de.x + (para.x - de.x) * k, y = de.y + (para.y - de.y) * k;
        return (l.cabo === "console" ? "" : `<circle cx="${x}" cy="${y}" r="4.5" class="rd-led ${e.ok ? "ok" : "ruim"}"/>`) + (rotulos && dist > 110 ? `<text x="${x}" y="${y - 8}" class="rd-porta-nome">${porta}</text>` : "");
      };
      return `<g data-lig="${i}" class="${caboSel === i ? "sel" : ""}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="rd-pega"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="rd-fio ${l.cabo}" stroke="${CORES_CABO[l.cabo]}"/>${ponta(a, b, l.a[1])}${ponta(b, a, l.b[1])}</g>`;
    }).join("");
    for (const d of rede.dev) for (const p of M.portasDe(d).filter(x => x.startsWith("wifi"))) {
      const a = M.apDoCliente(rede, d, p);
      if (a) fios += `<line x1="${d.x}" y1="${d.y}" x2="${a.x}" y2="${a.y}" class="rd-ar b${M.barras(d, a)}"/>`;
    }
    q(".rd-cabos").innerHTML = fios;
    q(".rd-aparelhos").innerHTML = rede.dev.map(d => {
      const ip = M.interfacesIp(d).filter(i => !i.apipa).map(i => i.ip).slice(0, 2).join(" · ");
      const wp = M.portasDe(d).find(p => p.startsWith("wifi") && M.apDoCliente(rede, d, p)), n = wp ? M.barras(d, M.apDoCliente(rede, d, wp)) : 0;
      return `<g data-dev="${d.id}" transform="translate(${d.x} ${d.y})" class="rd-dev${d.id === sel ? " sel" : ""}${d.ligado ? "" : " off"}${origem?.id === d.id ? " origem" : ""}" tabindex="0" role="button" aria-label="${esc(d.nome)}">
        <rect x="-42" y="-36" width="84" height="64" rx="10" class="rd-halo"/>${desenho(d)}${n ? `<g transform="translate(24 -24)">${[1, 2, 3, 4].map(i => `<rect x="${i * 4}" y="${8 - i * 3}" width="3" height="${i * 3}" fill="${i <= n ? "#12805c" : "#c5ccd8"}"/>`).join("")}</g>` : ""}
        <text y="40" class="rd-nome">${esc(d.nome)}</text>${ip ? `<text y="52" class="rd-ip">${ip}</text>` : ""}</g>`;
    }).join("") + (rede.dev.length ? "" : `<text x="${L / 2}" y="${A / 2}" class="rd-vazio">Bancada vazia: escolha um aparelho na barra acima</text>`);
  }
  const ponto = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
  let arrasto = null, ultimoClique = { id: "", t: 0 };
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
    if (!arrasto || ro) return;
    if (!arrasto.moveu && Math.hypot(ev.clientX - arrasto.x0, ev.clientY - arrasto.y0) < 6) return;
    const p = ponto(ev); arrasto.moveu = true;
    arrasto.d.x = Math.round(Math.max(42, Math.min(L - 42, p.x + arrasto.dx)));
    arrasto.d.y = Math.round(Math.max(36, Math.min(A - 56, p.y + arrasto.dy)));
    desenhar();
  });
  svg.addEventListener("pointerup", () => {
    if (!arrasto) return;
    const { d, moveu } = arrasto; arrasto = null;
    if (moveu) return mudou();
    const agora = Date.now(), duplo = ultimoClique.id === d.id && agora - ultimoClique.t < 400;
    ultimoClique = { id: d.id, t: agora };
    if (duplo && !ferramenta && temMesa(d)) return abrirMesa(d);
    escolher(d);
  });
  svg.addEventListener("pointercancel", () => { arrasto = null; });
  svg.addEventListener("keydown", ev => {
    const g = ev.target.closest("[data-dev]");
    if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); escolher(M.aparelho(rede, g.dataset.dev)); }
  });
  function escolher(d) {
    if (ferramenta) return escolherPorta(d);
    sel = d.id; caboSel = null; desenhar(); abrirPainel();
  }

  /* ---------- cabos ---------- */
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
    const pai = raiz.getBoundingClientRect(), pt = new DOMPoint(d.x, d.y).matrixTransform(svg.getScreenCTM());
    flutua.innerHTML = `<b>${esc(d.nome)}: qual porta?</b>` + portas.map(p => `<button type="button" data-porta="${p}" ${M.portaLivre(rede, d.id, p) ? "" : "disabled"}>${p}</button>`).join("");
    flutua.hidden = false;
    flutua.style.left = Math.max(8, Math.min(pt.x - pai.left - 90, pai.width - flutua.offsetWidth - 8)) + "px";
    flutua.style.top = Math.max(8, Math.min(pt.y - pai.top + 24, pai.height - flutua.offsetHeight - 8)) + "px";
    flutua.onclick = ev => {
      const b = ev.target.closest("[data-porta]");
      if (b) { fecharFlutua(); ligarPonta(d, b.dataset.porta); }
    };
    flutua.querySelector("button:not(:disabled)")?.focus();
  }
  function ligarPonta(d, porta) {
    if (!origem) { origem = { id: d.id, porta }; desenhar(); return avisar(`Uma ponta em ${d.nome} (${porta}). Agora clique no outro aparelho.`); }
    const r = M.conectar(rede, [origem.id, origem.porta], [d.id, porta], ferramenta);
    if (r.erro) { origem = null; desenhar(); return avisar(r.erro, "erro"); }
    const e = M.estadoCabo(rede, rede.lig.at(-1));
    origem = null; usarCabo(ferramenta); mudou(); abrirPainel();
    avisar(e.ok ? "Ligado, com sinal (luz verde)." : "Cabo colocado, mas sem sinal: " + e.motivo + ".", e.ok ? "ok" : "erro");
  }
  function fecharFlutua() { flutua.hidden = true; flutua.onclick = null; }

  /* ---------- área de trabalho ---------- */
  const temMesa = d => M.TIPOS[d.tipo].host && !M.TIPOS[d.tipo].iot && d.tipo !== "impressora";
  const sessao = d => { let s = sessoes.get(d.id); if (!s) sessoes.set(d.id, s = { linhas: [M.TIPOS[d.tipo].cli ? `${d.nome}: linha de comando. Digite ? para ver os comandos.` : "Terminal. Digite help para ver os comandos."], hist: [], h: 0 }); return s; };
  function abrirMesa(d, app) {
    if (ro) return;
    if (!d.ligado) return avisar(`${d.nome} está desligado.`, "erro");
    abrirDesktop({
      rede, host: raiz, gravar, animar, avisar, sessao, terminal: pTerminal,
      mudou: () => { mudou(); abrirPainel(); },
      configurar: (c, x) => {
        const redesenhar = () => { pConfig(x, c); };
        redesenhar();
        c.onchange = ev => mudarCampo(x, ev.target, redesenhar);
        c.onclick = ev => botaoCampo(x, c, ev, redesenhar);
      }
    }, d, app);
  }

  /* ---------- painel do aparelho ---------- */
  function abrirPainel() {
    painel.classList.toggle("aberto", !!(dev() || rede.lig[caboSel]));
    const d = dev();
    if (!d) {
      const l = rede.lig[caboSel];
      if (l) {
        const e = M.estadoCabo(rede, l), nome = x => `${esc(M.aparelho(rede, x[0]).nome)} (${x[1]})`;
        painel.innerHTML = `<header><h2>${M.CABOS[l.cabo].nome}</h2><button type="button" data-fechar aria-label="Fechar">×</button></header>
          <div class="rd-conteudo"><p>${nome(l.a)} ↔ ${nome(l.b)}</p><p class="rd-estado ${e.ok ? "ok" : "ruim"}">${e.ok ? "● Com sinal" : "● Sem sinal: " + esc(e.motivo)}</p><p>${esc(M.CABOS[l.cabo].dica)}</p>${ro ? "" : `<button type="button" class="rd-perigo" data-tirar-cabo="${caboSel}">Tirar o cabo</button>`}</div>`;
      } else painel.innerHTML = `<div class="rd-conteudo"><h2>Como funciona</h2><ol><li>Coloque os aparelhos na bancada.</li><li>Escolha um cabo e ligue as portas.</li><li>Configure os endereços e serviços.</li><li>Teste pela área de trabalho ou pelo terminal.</li></ol></div>`;
      return;
    }
    const abas = [["hw", "Equipamento"], ["cfg", "Configurar"], ...(temMesa(d) ? [["mesa", "Área de trabalho"]] : []), ...(M.TIPOS[d.tipo].cli ? [["term", "Terminal"]] : [])];
    if (!abas.some(a => a[0] === aba)) aba = "hw";
    painel.innerHTML = `<header><h2>${esc(d.nome)} <small>${M.TIPOS[d.tipo].nome}</small></h2><button type="button" data-fechar aria-label="Fechar">×</button></header>
      <nav role="tablist">${abas.map(([k, n]) => `<button type="button" role="tab" data-aba-rd="${k}" aria-selected="${k === aba}">${n}</button>`).join("")}</nav>
      <div class="rd-conteudo"></div>`;
    const c = painel.querySelector(".rd-conteudo");
    if (aba === "hw") pHardware(d, c);
    else if (aba === "cfg") pConfig(d, c);
    else if (aba === "term") pTerminal(c, d);
    else c.innerHTML = `<p>Abra o computador para usar os aplicativos: terminal, configuração de IP, navegador, Wi-Fi, monitor IoT, mensagens e mais.</p><button type="button" class="rd-principal" data-mesa="">Abrir a área de trabalho</button>${[["terminal", "Terminal"], ["web", "Navegador"], ["ip", "Configuração de IP"]].map(([k, n]) => `<button type="button" data-mesa="${k}">${n}</button>`).join("")}`;
    if (ro) c.querySelectorAll("input, select, button").forEach(x => { x.disabled = true; });
  }
  function pHardware(d, c) {
    const T = M.TIPOS[d.tipo];
    const porta = p => {
      const l = rede.lig.find(x => (x.a[0] === d.id && x.a[1] === p) || (x.b[0] === d.id && x.b[1] === p));
      const sem = M.ehSemFio(p), ligado = sem ? (p === "radio" ? d.ligado : !!M.apDoCliente(rede, d, p)) : !!l && M.estadoCabo(rede, l).ok;
      return `<span class="rd-porta${l || (sem && ligado) ? " usada" : ""}"><i class="${ligado ? "ok" : l ? "ruim" : ""}"></i>${p}</span>`;
    };
    let extra = "";
    if (T.iot === "sensor") extra = d.tipo === "sensor_temp"
      ? `<label>Temperatura do ambiente: <b data-mostra>${d.valor} °C</b><input type="range" min="0" max="50" value="${d.valor}" data-valor></label>`
      : `<button type="button" class="rd-principal" data-detectar>${d.valor ? "Parar de simular" : d.tipo === "sensor_mov" ? "Simular alguém passando" : "Simular fumaça"}</button>`;
    if (T.iot === "atuador") extra = `<p>Estado: <b>${d.on ? "ligado" : "desligado"}</b></p><button type="button" data-botao>Apertar o botão do aparelho</button>`;
    c.innerHTML = `<div class="rd-gabinete${d.ligado ? "" : " off"}"><button type="button" class="rd-energia" data-energia aria-pressed="${d.ligado}" title="Ligar ou desligar">⏻ ${d.ligado ? "Ligado" : "Desligado"}</button><div class="rd-portas">${M.portasDe(d).map(porta).join("")}</div></div>${extra}
      ${T.slots ? `<h3>Placas e módulos</h3>${d.mods.map((m, i) => `<div class="rd-slot"><span>Encaixe ${i + 1}</span><select data-slot="${i}" ${d.ligado ? "disabled" : ""} aria-label="Encaixe ${i + 1}"><option value="">vazio</option>${Object.entries(M.MODULOS).filter(([, x]) => x.serve.includes(d.tipo)).map(([k, x]) => `<option value="${k}" ${m === k ? "selected" : ""}>${x.nome}</option>`).join("")}</select></div>`).join("")}
      <p class="rd-nota">${d.ligado ? "Desligue o aparelho antes de abrir e trocar placas." : "Escolha a placa, encaixe e ligue de novo."}</p>` : ""}
      <button type="button" class="rd-perigo" data-apagar>Remover da bancada</button>`;
  }
  const campo = (rotulo, k, v, extra = "") => `<label>${rotulo}<input data-k="${k}" value="${esc(v ?? "")}" autocomplete="off" spellcheck="false" ${extra}></label>`;
  const marca = (rotulo, k, v) => `<label class="rd-marca"><input type="checkbox" data-k="${k}" ${v ? "checked" : ""}> ${rotulo}</label>`;
  const escolha = (rotulo, k, v, ops) => `<label>${rotulo}<select data-k="${k}">${ops.map(([o, n]) => `<option value="${o}" ${String(v) === String(o) ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
  const bloco = (titulo, dentro) => `<fieldset><legend>${titulo}</legend>${dentro}</fieldset>`;
  const interfaceIp = (d, p) => {
    const i = M.iface(d, p), k = M.configIp(d, p);
    return bloco(p, (p.startsWith("wifi") ? campo("Rede Wi-Fi (SSID)", p + ".ssid", i.ssid) + campo("Senha do Wi-Fi", p + ".senha", i.senha) : "") +
      marca("Receber IP automaticamente (DHCP)", p + ".dhcp", i.dhcp) +
      (i.dhcp ? `<p class="rd-nota">${k?.apipa ? "Sem resposta do DHCP: endereço automático " + k.ip : "Recebido: <b>" + k.ip + "</b> / " + k.mask + " de " + esc(i.lease.de)}</p><button type="button" data-renovar="${p}">Pedir IP de novo</button>`
        : campo("Endereço IPv4", p + ".ip", i.ip, 'inputmode="decimal" placeholder="192.168.0.1"') + campo("Máscara de sub-rede", p + ".mask", i.mask, 'inputmode="decimal" placeholder="255.255.255.0"')) +
      `<p class="rd-nota">MAC ${M.macDe(d, p)}</p>`);
  };
  function pConfig(d, c) {
    const T = M.TIPOS[d.tipo];
    let h = campo("Nome", "nome", d.nome, 'maxlength="15"');
    if (d.tipo === "internet") h = `<p>Este é o provedor. Ele usa <b>${M.NUVEM.ip}</b> (máscara ${M.NUVEM.mask}), responde DNS em <b>${M.NUVEM.publico}</b> e tem o site <b>${M.NUVEM.site}</b>.</p>`;
    else if (d.tipo === "switch") {
      h += `<p class="rd-nota">Também dá para configurar tudo pelo Terminal.</p>` + bloco("Portas", `<table class="rd-tabela"><tr><th>Porta</th><th>Modo</th><th>VLAN</th></tr>${M.portasDe(d).filter(M.ehDados).map(p => { const i = M.iface(d, p); return `<tr><td>${p}</td><td><select data-k="porta.${p}.modo" aria-label="Modo ${p}"><option value="access" ${i.modo !== "trunk" ? "selected" : ""}>acesso</option><option value="trunk" ${i.modo === "trunk" ? "selected" : ""}>trunk</option></select></td><td><input data-k="porta.${p}.vlan" type="number" min="1" max="4094" value="${i.vlan}" aria-label="VLAN ${p}" ${i.modo === "trunk" ? "disabled" : ""}></td></tr>`; }).join("")}</table>`);
    } else if (d.tipo === "roteador") {
      h += M.portasDe(d).filter(M.ehDados).map(p => { const i = M.iface(d, p); return bloco(p, marca("Interface ativa (no shutdown)", p + ".up", i.up) + campo("Endereço IPv4", p + ".ip", i.ip, 'inputmode="decimal"') + campo("Máscara", p + ".mask", i.mask, 'inputmode="decimal"')); }).join("");
      h += bloco("Rotas estáticas", d.cfg.rotas.map((r, i) => `<div class="rd-reg"><span>${r.rede} ${r.mask} → ${r.via}</span><button type="button" data-tira-rota="${i}" aria-label="Apagar rota">×</button></div>`).join("") + `<input data-rota-rede placeholder="Rede (0.0.0.0)" aria-label="Rede"><input data-rota-mask placeholder="Máscara" aria-label="Máscara da rota"><input data-rota-via placeholder="Próximo salto" aria-label="Próximo salto"><button type="button" data-mais-rota>Adicionar rota</button>`);
      const [nome, pool] = Object.entries(d.cfg.pools)[0] || ["LAN", {}];
      h += bloco("Servidor DHCP (" + esc(nome) + ")", campo("Rede", "pool.rede", pool.rede) + campo("Máscara", "pool.mask", pool.mask) + campo("Gateway entregue", "pool.gw", pool.gw) + campo("DNS entregue", "pool.dns", pool.dns));
      h += bloco("Acesso remoto", campo("Senha do enable", "segredo", d.cfg.segredo) + campo("Senha do Telnet (line vty)", "vty", d.cfg.vty));
    } else if (d.tipo === "ap") {
      h += bloco("Rede sem fio", campo("Nome da rede (SSID)", "ssid", d.cfg.ssid) + campo("Senha (vazio = aberta)", "senha", d.cfg.senha) + escolha("Banda", "banda", d.cfg.banda, Object.entries(M.BANDAS).map(([k, b]) => [k, b.nome])) +
        escolha("Canal", "canal", d.cfg.canal, (d.cfg.banda === "5" ? [36, 40, 44, 48] : [1, 6, 11]).map(x => [x, x])) + `<label>Potência (alcance): <b data-mostra>${d.cfg.alcance}</b><input type="range" min="100" max="420" step="10" value="${d.cfg.alcance}" data-k="alcance"></label>`);
    } else {
      h += M.portasDe(d).filter(M.ehDados).map(p => interfaceIp(d, p)).join("");
      h += campo("Gateway padrão", "gw", d.cfg.gw, 'inputmode="decimal"') + campo("Servidor DNS", "dns", d.cfg.dns, 'inputmode="decimal"');
      if (T.iot) {
        const r = registroDe(rede, d);
        h += bloco("Servidor IoT", campo("Endereço do servidor", "iot.servidor", d.cfg.iot.servidor) + campo("Usuário", "iot.usuario", d.cfg.iot.usuario) + campo("Senha", "iot.senha", d.cfg.iot.senha) + `<p class="rd-estado ${r.ok ? "ok" : "ruim"}">${r.ok ? "● Cadastrado em " + esc(r.servidor.nome) : "● " + esc(r.erro)}</p>`);
      }
      if (d.tipo === "servidor") {
        const { dhcp: k, dns, web, iot } = d.cfg;
        h += bloco("Serviço DHCP", marca("Ligado", "dhcp.ativo", k.ativo) + campo("Do IP", "dhcp.inicio", k.inicio) + campo("Até o IP", "dhcp.fim", k.fim) + campo("Máscara", "dhcp.mask", k.mask) + campo("Gateway entregue", "dhcp.gw", k.gw) + campo("DNS entregue", "dhcp.dns", k.dns));
        h += bloco("Serviço DNS", marca("Ligado", "dns.ativo", dns.ativo) + dns.registros.map((r, i) => `<div class="rd-reg"><span>${esc(r.nome)} → ${esc(r.ip)}</span><button type="button" data-tira-dns="${i}" aria-label="Apagar">×</button></div>`).join("") + `<input data-dns-nome placeholder="escola.com" aria-label="Nome"><input data-dns-ip placeholder="192.168.1.2" aria-label="IP do nome"><button type="button" data-mais-dns>Adicionar nome</button>`);
        h += bloco("Página web", marca("Ligada", "web.ativo", web.ativo) + campo("Texto da página", "web.texto", web.texto));
        h += bloco("Serviço IoT", marca("Ligado", "iot.ativo", iot.ativo) + campo("Usuário", "iot.usuario", iot.usuario) + campo("Senha", "iot.senha", iot.senha));
      }
    }
    c.innerHTML = h;
    if (ro) c.querySelectorAll("input, select, button").forEach(x => { x.disabled = true; });
  }
  function aplicar(d, k, v) {
    const partes = k.split("."), [a, b] = partes;
    const texto = String(v).trim();
    if (k === "nome") {
      if (!/^[\w-]{1,15}$/.test(texto) || rede.dev.some(x => x !== d && x.nome.toLowerCase() === texto.toLowerCase())) return avisar("Nome sem espaços, até 15 letras e sem repetir.", "erro");
      d.nome = texto;
    } else if (["gw", "dns", "ssid", "senha", "segredo", "vty"].includes(k)) d.cfg[k] = texto;
    else if (k === "banda") { d.cfg.banda = v; d.cfg.canal = v === "5" ? 36 : 6; }
    else if (k === "canal" || k === "alcance") d.cfg[k] = Number(v);
    else if (a === "porta") {
      const i = M.iface(d, b);
      if (partes[2] === "modo") i.modo = v;
      else { const n = Number(v); if (!(n >= 1 && n <= 4094)) return avisar("VLAN de 1 a 4094.", "erro"); i.vlan = n; d.cfg.vlans[n] ??= "VLAN" + String(n).padStart(4, "0"); }
    } else if (a === "pool") { const nome = Object.keys(d.cfg.pools)[0] || "LAN"; (d.cfg.pools[nome] ||= {})[b] = texto; }
    else if (["dhcp", "dns", "web", "iot"].includes(a)) d.cfg[a][b] = typeof v === "boolean" ? v : texto;
    else if (b === "dhcp") {
      if (v) { const r = M.pedirIp(rede, d, a); avisar(r.ok ? `${d.nome} recebeu ${r.lease.ip}.` : r.erro, r.ok ? "ok" : "erro"); if (r.ok) animar([{ caminho: r.caminho, ok: true }]); }
      else { delete M.iface(d, a).dhcp; delete M.iface(d, a).lease; }
    } else {
      const i = M.iface(d, a);
      i[b] = typeof v === "boolean" ? v : texto;
      if ((b === "ssid" || b === "senha") && i.dhcp) M.pedirIp(rede, d, a);
    }
    if (texto && /(^|\.)(ip|gw|inicio|fim|rede)$|^dns$|(dhcp|pool)\.(gw|dns)$/.test(k) && M.ipNum(texto) == null) avisar(`"${texto}" não é um endereço IP válido (quatro números de 0 a 255).`, "erro");
    if (texto && /mask$/.test(k) && !M.maskOk(texto)) avisar(`"${texto}" não é uma máscara válida.`, "erro");
    mudou();
  }
  // os mesmos campos e botões valem no painel e na janela "Configuração de IP" do computador
  function mudarCampo(d, t, redesenhar) {
    if (ro || !t.dataset.k) return;
    aplicar(d, t.dataset.k, t.type === "checkbox" ? t.checked : t.value);
    if (t.type === "checkbox" || t.tagName === "SELECT" || t.dataset.k.startsWith("iot.")) redesenhar();
  }
  function botaoCampo(d, onde, ev, redesenhar) {
    const b = ev.target.closest("button");
    if (!b || ro) return;
    const val = s => onde.querySelector(s).value.trim();
    if (b.dataset.renovar) aplicar(d, b.dataset.renovar + ".dhcp", true);
    else if (b.hasAttribute("data-mais-dns")) {
      if (!val("[data-dns-nome]") || M.ipNum(val("[data-dns-ip]")) == null) return avisar("Informe o nome e um IP válido.", "erro");
      d.cfg.dns.registros.push({ nome: val("[data-dns-nome]"), ip: val("[data-dns-ip]") }); mudou();
    } else if (b.dataset.tiraDns != null) { d.cfg.dns.registros.splice(+b.dataset.tiraDns, 1); mudou(); }
    else if (b.hasAttribute("data-mais-rota")) {
      const [r, k, via] = ["rede", "mask", "via"].map(x => val(`[data-rota-${x}]`));
      if (M.ipNum(r) == null || !M.maskOk(k) || M.ipNum(via) == null) return avisar("Preencha rede, máscara e próximo salto.", "erro");
      d.cfg.rotas.push({ rede: M.redeDe(r, k), mask: k, via }); mudou();
    } else if (b.dataset.tiraRota != null) { d.cfg.rotas.splice(+b.dataset.tiraRota, 1); mudou(); }
    else return;
    redesenhar();
  }
  function pTerminal(c, d) {
    const s = sessao(d);
    c.innerHTML = `<div class="rd-term"><pre></pre><form><label><span></span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Comando"></label></form></div>`;
    const pre = c.querySelector("pre"), inp = c.querySelector("input"), pr = c.querySelector("label span");
    const pinta = () => { pre.textContent = s.linhas.join("\n"); pr.textContent = promptDe(d, s); inp.type = s.pede ? "password" : "text"; pre.scrollTop = pre.scrollHeight; };
    c.querySelector("form").onsubmit = ev => {
      ev.preventDefault();
      if (ro) return;
      const t = inp.value, secreto = !!s.pede; inp.value = "";
      const antes = promptDe(d, s), r = executar(rede, d, s, t);
      if (t.trim() && !secreto) { s.hist.push(t); s.h = s.hist.length; }
      if (r.limpar) s.linhas = []; else s.linhas.push(antes + " " + (secreto ? "" : t), ...r.linhas);
      s.linhas = s.linhas.slice(-200);
      pinta();
      if (r.animar?.length) animar(r.animar);
      if (r.mudou) { mudou(); pr.textContent = promptDe(d, s); const h = painel.querySelector("h2"); if (h && sel === d.id) h.firstChild.textContent = d.nome + " "; }
      else { gravar(); pintarGuia(); }
    };
    inp.onkeydown = ev => {
      if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
      ev.preventDefault(); s.h = Math.max(0, Math.min(s.hist.length, s.h + (ev.key === "ArrowUp" ? -1 : 1))); inp.value = s.hist[s.h] || "";
    };
    pre.onclick = () => { if (!String(getSelection())) inp.focus({ preventScroll: true }); };
    pinta();
    inp.disabled = ro;
    if (matchMedia("(pointer:fine)").matches) inp.focus({ preventScroll: true });
  }
  painel.addEventListener("click", ev => {
    const d = dev(), b = ev.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-fechar")) { sel = null; caboSel = null; desenhar(); return abrirPainel(); }
    if (b.dataset.abaRd) { aba = b.dataset.abaRd; return abrirPainel(); }
    if (ro) return;
    if (b.dataset.tirarCabo != null) { M.desconectar(rede, +b.dataset.tirarCabo); caboSel = null; mudou(); return abrirPainel(); }
    if (!d) return;
    if (b.dataset.mesa != null) return abrirMesa(d, b.dataset.mesa);
    if (b.hasAttribute("data-energia")) d.ligado = !d.ligado;
    else if (b.hasAttribute("data-apagar")) { M.removerAparelho(rede, d.id); sessoes.delete(d.id); sel = null; }
    else if (b.hasAttribute("data-detectar")) d.valor = d.valor ? 0 : 1;
    else if (b.hasAttribute("data-botao")) d.on = !d.on;
    else return botaoCampo(d, painel, ev, abrirPainel);
    mudou(); abrirPainel();
  });
  painel.addEventListener("input", ev => {
    const t = ev.target, d = dev();
    if (t.type !== "range" || !d || ro) return;
    const m = t.parentElement.querySelector("[data-mostra]");
    if (t.hasAttribute("data-valor")) { d.valor = Number(t.value); if (m) m.textContent = d.valor + " °C"; aplicarRegras(rede); }
    else { d.cfg.alcance = Number(t.value); if (m) m.textContent = d.cfg.alcance; }
    gravar(); desenhar(); pintarGuia();
  });
  painel.addEventListener("change", ev => {
    const d = dev(), t = ev.target;
    if (!d || ro || t.type === "range") return;
    if (t.dataset.slot == null) return mudarCampo(d, t, abrirPainel);
    const antes = M.portasDe(d);
    d.mods[+t.dataset.slot] = t.value;
    const depois = M.portasDe(d), sumiram = antes.filter(p => !depois.includes(p));
    rede.lig = rede.lig.filter(l => !((l.a[0] === d.id && sumiram.includes(l.a[1])) || (l.b[0] === d.id && sumiram.includes(l.b[1]))));
    mudou(); abrirPainel();
  });

  /* ---------- pacote viajando ---------- */
  function animar(lista) {
    const g = q(".rd-pacotes");
    lista.slice(0, 4).forEach((a, n) => {
      const pts = a.caminho.map(id => M.aparelho(rede, id)).filter(Boolean);
      if (pts.length < 2) return;
      const trajeto = a.ok ? [...pts, ...pts.slice(0, -1).reverse()] : pts;
      const e = document.createElementNS("http://www.w3.org/2000/svg", "g");
      e.setAttribute("class", "rd-pacote");
      e.innerHTML = `<rect x="-11" y="-8" width="22" height="16" rx="3"/><path d="M-9 -6l9 7 9-7" class="rd-carta"/>`;
      g.appendChild(e);
      const an = e.animate(trajeto.map(p => ({ transform: `translate(${p.x}px, ${p.y}px)` })), { duration: 420 * (trajeto.length - 1), delay: n * 250, fill: "both", easing: "linear" });
      an.onfinish = () => {
        e.innerHTML = `<circle r="11"/><path d="${a.ok ? "M-5 0l4 4 7-8" : "M-4 -4l8 8M4 -4l-8 8"}" class="rd-carta"/>`; e.classList.add(a.ok ? "ok" : "ruim");
        const t = setTimeout(() => { e.remove(); timers.delete(t); }, 900); timers.add(t);
      };
    });
  }

  /* ---------- atividades guiadas (opcionais) ---------- */
  const hostsOps = (marcado = 0) => rede.dev.filter(d => M.TIPOS[d.tipo].host || d.tipo === "roteador").map((d, i) => `<option ${i === marcado ? "selected" : ""}>${esc(d.nome)}</option>`).join("");
  function pintarGuia() {
    if (prova) return;
    guia.hidden = !guias;
    if (!guias) return;
    const g = guiaDe(rede.guia);
    if (!g) {
      guia.innerHTML = `<header><b>Atividades sugeridas</b><button type="button" data-fecha aria-label="Fechar">×</button></header><div>
        <p class="rd-nota">Roteiros para treinar, se quiser. Cada um mostra o passo a passo e confere o que já está feito.</p>
        ${GUIAS.map(x => `<button type="button" class="rd-ativ" data-guia="${x.id}"><b>${esc(x.nome)}</b><small>${x.nivel} · ${esc(x.sobre)}</small></button>`).join("")}
        <h3>Testar minha rede</h3><div class="rd-reg"><select data-de aria-label="De">${hostsOps()}</select><span>→</span><select data-para aria-label="Para">${hostsOps(1)}</select></div><button type="button" data-testar>Testar comunicação</button><p data-resultado class="rd-estado"></p>
        <h3>Para o professor</h3><button type="button" data-questao>Gerar questão de prova com esta rede</button></div>`;
      return;
    }
    const feitos = g.passos.map(([, v]) => v ? verificar(rede, v) : null), total = feitos.filter(x => x !== null).length;
    guia.innerHTML = `<header><b>${esc(g.nome)}</b><button type="button" data-fecha aria-label="Fechar">×</button></header><div>
      <p class="rd-nota">${esc(g.sobre)}</p><ol>${g.passos.map(([t], i) => `<li class="${feitos[i] ? "ok" : ""}">${esc(t)}</li>`).join("")}</ol>
      <p><b>${feitos.filter(Boolean).length} de ${total}</b> passos conferidos.</p>
      <button type="button" data-voltar>Outras atividades</button><button type="button" data-guia="${g.id}">Recomeçar o cenário</button></div>`;
  }
  function trocarRede(nova) {
    rede.dev = nova.dev; rede.lig = nova.lig; rede.guia = nova.guia || "";
    sel = null; caboSel = null; origem = null; sessoes.clear(); raiz.querySelector(".rd-desktop")?.remove();
    mudou(); abrirPainel();
  }
  // trocar a bancada apaga o que está montado: pede um segundo clique
  const confirmarTroca = b => {
    if (!rede.dev.length || b.dataset.certeza) return true;
    b.dataset.certeza = "1"; (b.querySelector("small") || b).textContent = "Clique de novo: a bancada atual será trocada.";
    return false;
  };
  guia.addEventListener("click", ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-fecha")) { guias = false; return pintarGuia(); }
    if (b.hasAttribute("data-voltar")) { rede.guia = ""; gravar(); return pintarGuia(); }
    if (b.dataset.guia) { if (confirmarTroca(b)) trocarRede({ ...guiaDe(b.dataset.guia).cenario(), guia: b.dataset.guia }); return; }
    if (b.hasAttribute("data-questao")) return gerarQuestao();
    if (b.hasAttribute("data-testar")) {
      const de = M.porNome(rede, guia.querySelector("[data-de]").value), para = M.porNome(rede, guia.querySelector("[data-para]").value), out = guia.querySelector("[data-resultado]");
      if (!de || !para) return;
      const ip = M.interfacesIp(para).find(i => !i.apipa)?.ip, r = ip ? M.ping(rede, de, ip) : { erro: `${para.nome} ainda não tem IP.` };
      if (r.caminho?.length > 1) animar([{ caminho: r.caminho, ok: !!r.ok }]);
      out.textContent = r.ok ? `● ${de.nome} fala com ${para.nome}.` : "● " + r.erro; out.className = "rd-estado " + (r.ok ? "ok" : "ruim");
    }
  });

  /* ---------- questão de prova a partir da rede montada ---------- */
  function gerarQuestao() {
    if (!rede.dev.length) return avisar("Monte primeiro a solução da questão na bancada.", "erro");
    const lista = sugerir(rede), f = document.createElement("div");
    f.className = "rd-desktop";
    f.innerHTML = `<form class="rd-pc"><div class="rd-pc-topo"><b>Gerar questão de prova</b><span></span><button type="button" data-sair aria-label="Fechar">×</button></div><div class="rd-pc-corpo rd-form">
      <p class="rd-nota">A bancada atual é a <b>solução</b>. Marque o que será cobrado; o arquivo gerado é importado em Bancos de questões.</p>
      <label>Matéria<input name="materia" value="Redes de Computadores" required></label><label>Tema<input name="tema" value="Configuração de rede" required></label>
      <label>Enunciado (o que o aluno deve fazer)<textarea name="enunciado" required placeholder="Ex.: Ligue os computadores ao switch e configure os endereços 192.168.0.1 a .3."></textarea></label>
      <label>O aluno começa com<select name="inicio"><option value="aparelhos">os aparelhos, sem cabos nem configuração</option><option value="vazia">a bancada vazia</option><option value="cabos">os aparelhos e cabos, sem configuração</option></select></label>
      <fieldset><legend>O que cobrar</legend>${lista.map((v, i) => `<label class="rd-marca"><input type="checkbox" value="${i}" ${v.t === "cabo" || v.t === "ping" ? "" : "checked"}> ${esc(textoVerificacao(v))}</label>`).join("") || "<p>Configure a rede para aparecerem opções.</p>"}</fieldset>
      <button type="submit" class="rd-principal">Baixar a questão</button></div></form>`;
    raiz.appendChild(f);
    f.addEventListener("click", ev => { if (ev.target === f || ev.target.closest("[data-sair]")) f.remove(); });
    f.querySelector("form").onsubmit = ev => {
      ev.preventDefault();
      const form = ev.target, verificacoes = [...form.querySelectorAll("input[type=checkbox]:checked")].map(x => lista[+x.value]);
      if (!verificacoes.length) return avisar("Marque pelo menos um item para cobrar.", "erro");
      const questao = { tipo: "diagrama", diagrama: "rede", tema: form.tema.value.trim(), peso: 1, enunciado: form.enunciado.value.trim(),
        inicial: JSON.stringify(redeInicial(form.inicio.value)), gabarito: { verificacoes }, explicacao: "" };
      const banco = { titulo: form.tema.value.trim() + " (rede)", materia: form.materia.value.trim(), questoes: [questao] };
      const url = URL.createObjectURL(new Blob([JSON.stringify(banco, null, 1)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "questao-rede.json" });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      f.remove(); avisar("Questão baixada. Importe em Painel › Bancos de questões.", "ok");
    };
  }
  function redeInicial(modo) {
    const r = M.novaRede(), novoId = {};
    if (modo === "vazia") return r;
    for (const d of rede.dev) {
      const n = M.novoAparelho(r, d.tipo, d.x, d.y);
      n.nome = d.nome; n.mods = [...d.mods]; novoId[d.id] = n.id;
      if (d.tipo === "ap") n.cfg.ssid = d.cfg.ssid;
    }
    if (modo === "cabos") r.lig = rede.lig.map(l => ({ a: [novoId[l.a[0]], l.a[1]], b: [novoId[l.b[0]], l.b[1]], cabo: l.cabo }));
    return r;
  }

  q(".rd-barra").addEventListener("click", ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.cat != null) { categoria = +b.dataset.cat; el.querySelectorAll("[data-cat]").forEach(x => x.setAttribute("aria-selected", x === b)); pintarPecas(); }
    else if (b.dataset.novo) {
      const n = rede.dev.length, d = M.novoAparelho(rede, b.dataset.novo, 100 + (n % 6) * 118, 90 + (Math.floor(n / 6) % 4) * 112);
      sel = d.id; caboSel = null; mudou(); abrirPainel();
    } else if (b.dataset.cabo) usarCabo(b.dataset.cabo);
    else if (b.hasAttribute("data-rotulos")) { rotulos = !rotulos; b.setAttribute("aria-pressed", rotulos); desenhar(); }
    else if (b.hasAttribute("data-guias")) { guias = !guias; pintarGuia(); }
    else if (b.hasAttribute("data-reiniciar")) {
      if (b.dataset.certeza) { delete b.dataset.certeza; b.textContent = "Recomeçar"; trocarRede(M.lerRede(inicial)); }
      else { b.dataset.certeza = "1"; b.textContent = "Clique de novo"; }
    }
  });
  function tecla(ev) {
    if (!el.isConnected || (!raiz.contains(ev.target) && ev.target !== document.body) || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    if (ev.key === "Escape") { fecharFlutua(); raiz.querySelector(".rd-desktop")?.remove(); if (ferramenta) usarCabo(ferramenta); }
    if (ev.key !== "Delete" || ro) return;
    if (dev()) { M.removerAparelho(rede, sel); sel = null; mudou(); abrirPainel(); }
    else if (rede.lig[caboSel]) { M.desconectar(rede, caboSel); caboSel = null; mudou(); abrirPainel(); }
  }
  document.addEventListener("keydown", tecla);

  pintarPecas(); avisar(DICA_INICIAL); desenhar(); abrirPainel(); pintarGuia();
  return {
    valor: () => JSON.stringify(rede),
    avaliar: lista => avaliar(rede, lista),
    destruir() { document.removeEventListener("keydown", tecla); timers.forEach(clearTimeout); clearTimeout(avisoT); el.innerHTML = ""; }
  };
}
