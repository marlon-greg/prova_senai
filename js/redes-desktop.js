// Laboratório de Redes: a área de trabalho dos computadores, notebooks, celulares e servidores (janelas com aplicativos).
import * as M from "./redes-motor.js";
import { acessarIoT, aplicarRegras, condicao } from "./redes-iot.js";

export const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const svg = p => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const APPS = {
  terminal: ["Terminal", "#14213d", '<path d="M4 6h16v12H4zM7 10l3 2-3 2M12 15h4"/>'],
  ip: ["Configuração de IP", "#2459c7", '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/>'],
  wifi: ["Wi-Fi", "#0d7f99", '<path d="M3 9a13 13 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4.5 4.5 0 0 1 6 0M12 19.5v0"/>'],
  web: ["Navegador", "#c46a04", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-6 5-6 13 0 18M12 3c6 5 6 13 0 18"/>'],
  iot: ["Monitor IoT", "#12805c", '<path d="M4 11l8-7 8 7v9H4zM9 20v-6h6v6"/>'],
  msg: ["Mensagens", "#7049c9", '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'],
  firewall: ["Firewall", "#b3261e", '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>'],
  notas: ["Bloco de notas", "#8a5600", '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>']
};
const appsDe = d => ["terminal", "ip", ...(M.portasDe(d).some(p => p.startsWith("wifi")) ? ["wifi"] : []), "web", "iot", "msg", "firewall", "notas"];
const barrasHTML = n => `<span class="rd-barras" title="Sinal ${n} de 4">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? "on" : ""}" style="height:${i * 4}px"></i>`).join("")}</span>`;

/* ctx = { rede, host, mudou(), animar(lista), avisar(texto, tipo), terminal(el, d), configurar(el, d), sessao(d) } */
export function abrirDesktop(ctx, d, appInicial = "") {
  const { rede, host } = ctx;
  host.querySelector(".rd-desktop")?.remove();
  const el = document.createElement("div");
  el.className = "rd-desktop" + (d.tipo === "celular" ? " celular" : "");
  el.innerHTML = `<div class="rd-pc" role="dialog" aria-label="Área de trabalho de ${esc(d.nome)}">
    <div class="rd-pc-topo"><button type="button" data-inicio title="Início">⌂</button><b></b><span>${esc(d.nome)}</span><button type="button" data-sair title="Fechar" aria-label="Fechar">×</button></div>
    <div class="rd-pc-corpo"></div></div>`;
  host.appendChild(el);
  const corpo = el.querySelector(".rd-pc-corpo"), titulo = el.querySelector(".rd-pc-topo b");
  const mandar = (r, ok) => { if (r.caminho?.length > 1) ctx.animar([{ caminho: r.caminho, ok }]); };
  function inicio() {
    titulo.textContent = "Área de trabalho";
    corpo.className = "rd-pc-corpo mesa";
    corpo.innerHTML = appsDe(d).map(k => `<button type="button" data-app="${k}"><i style="background:${APPS[k][1]}">${svg(APPS[k][2])}</i>${APPS[k][0]}</button>`).join("");
  }
  function abrir(k) {
    titulo.textContent = APPS[k][0];
    corpo.className = "rd-pc-corpo app-" + k;
    corpo.innerHTML = "";
    ({ terminal: () => ctx.terminal(corpo, d), ip: () => ctx.configurar(corpo, d), wifi: aWifi, web: aWeb, iot: aIot, msg: aMsg, firewall: aFirewall, notas: aNotas })[k]();
  }
  function aWifi() {
    const porta = M.portasDe(d).find(p => p.startsWith("wifi")), c = M.iface(d, porta), atual = M.apDoCliente(rede, d, porta);
    const redes = rede.dev.filter(a => a.tipo === "ap" && a.ligado).map(a => [a, M.barras(d, a)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    corpo.innerHTML = redes.length ? redes.map(([a, n]) => `<form class="rd-rede" data-ap="${a.id}">${barrasHTML(n)}<span><b>${esc(a.cfg.ssid)}</b><small>${a.cfg.senha ? "protegida" : "aberta"} · ${a.cfg.banda} GHz · canal ${esc(a.cfg.canal)}${atual === a ? " · conectado ✔" : ""}</small></span>
      ${atual === a ? '<button type="submit" data-sai="1">Desconectar</button>' : `${a.cfg.senha ? `<input type="password" placeholder="senha" aria-label="Senha de ${esc(a.cfg.ssid)}" autocomplete="off">` : ""}<button type="submit">Conectar</button>`}</form>`).join("")
      : "<p>Nenhuma rede sem fio ao alcance. Aproxime o aparelho de um roteador Wi-Fi.</p>";
    corpo.querySelectorAll("form").forEach(f => f.onsubmit = ev => {
      ev.preventDefault();
      const a = M.aparelho(rede, f.dataset.ap), senha = f.querySelector("input")?.value || "";
      if (ev.submitter?.dataset.sai) { c.ssid = ""; c.senha = ""; }
      else if (senha !== (a.cfg.senha || "")) return ctx.avisar("Senha do Wi-Fi incorreta.", "erro");
      else { c.ssid = a.cfg.ssid; c.senha = senha; if (c.dhcp) M.pedirIp(rede, d, porta); }
      ctx.mudou(); aWifi();
    });
  }
  function aWeb() {
    corpo.innerHTML = `<form class="rd-url"><input aria-label="Endereço" placeholder="internet.com ou 192.168.1.2" autocomplete="off" spellcheck="false"><button type="submit">Ir</button></form><div class="rd-pagina"><p>Digite um endereço.</p></div>`;
    const pag = corpo.querySelector(".rd-pagina"), campo = corpo.querySelector("input");
    corpo.querySelector("form").onsubmit = ev => {
      ev.preventDefault();
      const url = campo.value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
      if (!url) return;
      const r = M.ping(rede, d, url, "tcp");
      mandar(r, !!r.ok);
      const falha = (t, m) => { pag.innerHTML = `<h3>${t}</h3><p>${esc(m)}</p>`; };
      if (!r.ok) return falha("Não foi possível acessar", r.erro);
      if (r.alvo.tipo === "internet") return void (pag.innerHTML = "<h3>🌎 internet.com</h3><p>Você chegou à Internet. Sua rede, o roteador, a rota e o DNS estão funcionando.</p>");
      if (!r.alvo.cfg.web?.ativo) return falha("Sem resposta na porta 80", `${r.alvo.nome} não tem serviço web ligado.`);
      pag.innerHTML = `<h3>${esc(url)}</h3><p class="texto">${esc(r.alvo.cfg.web.texto)}</p><small>200 OK · servido por ${esc(r.alvo.nome)}</small>`;
    };
    campo.focus();
  }
  function aIot() {
    const s = ctx.sessao(d), c = s.iot ||= { ip: "", usuario: "admin", senha: "" };
    if (!c.dentro) {
      corpo.innerHTML = `<form class="rd-form"><p>Entre no servidor IoT para ver e controlar os aparelhos.</p><label>Servidor<input name="ip" value="${esc(c.ip)}" placeholder="192.168.1.2" autocomplete="off"></label><label>Usuário<input name="usuario" value="${esc(c.usuario)}" autocomplete="off"></label><label>Senha<input name="senha" type="password" autocomplete="off"></label><button type="submit">Entrar</button></form>`;
      corpo.querySelector("form").onsubmit = ev => {
        ev.preventDefault();
        const f = ev.target, dados = { ip: f.ip.value.trim(), usuario: f.usuario.value, senha: f.senha.value }, r = acessarIoT(rede, d, dados.ip, dados.usuario, dados.senha);
        mandar(r, !!r.ok);
        if (!r.ok) return ctx.avisar(r.erro, "erro");
        Object.assign(c, dados, { dentro: true }); aIot();
      };
      return;
    }
    const r = acessarIoT(rede, d, c.ip, c.usuario, c.senha);
    if (!r.ok) { c.dentro = false; ctx.avisar(r.erro, "erro"); return aIot(); }
    const srv = r.servidor, sensores = r.lista.filter(x => M.TIPOS[x.tipo].iot === "sensor"), atuadores = r.lista.filter(x => M.TIPOS[x.tipo].iot === "atuador");
    const opcoes = l => l.map(x => `<option>${esc(x.nome)}</option>`).join("");
    corpo.innerHTML = `<div class="rd-iot">${r.lista.length ? r.lista.map(x => M.TIPOS[x.tipo].iot === "atuador"
        ? `<div class="rd-item"><span><b>${esc(x.nome)}</b><small>${M.TIPOS[x.tipo].nome}</small></span><button type="button" class="rd-chave" data-alterna="${x.id}" aria-pressed="${!!x.on}">${x.on ? "Ligado" : "Desligado"}</button></div>`
        : `<div class="rd-item"><span><b>${esc(x.nome)}</b><small>${M.TIPOS[x.tipo].nome}</small></span><em>${x.tipo === "sensor_temp" ? x.valor + " °C" : x.valor ? "detectado" : "normal"}</em></div>`).join("") : "<p>Nenhum aparelho cadastrado ainda.</p>"}
      <h3>Automações</h3>${srv.cfg.iot.regras.map((g, i) => { const se = M.porNome(rede, g.sensor); return `<div class="rd-item"><span>Se <b>${esc(g.sensor)}</b> ${esc(g.op)} ${esc(g.valor)}, ${esc(g.acao)} <b>${esc(g.alvo)}</b>${se && condicao(g, se) ? " · valendo agora" : ""}</span><button type="button" data-tira="${i}" aria-label="Apagar regra">×</button></div>`; }).join("")}
      ${sensores.length && atuadores.length ? `<form class="rd-regra">Se <select name="sensor" aria-label="Sensor">${opcoes(sensores)}</select><select name="op" aria-label="Condição"><option>&gt;</option><option>&lt;</option><option>=</option></select><input name="valor" type="number" value="28" aria-label="Valor"> <select name="acao" aria-label="Ação"><option>ligar</option><option>desligar</option></select><select name="alvo" aria-label="Aparelho">${opcoes(atuadores)}</select><button type="submit">Criar regra</button></form><p class="rd-nota">Para presença e fumaça, use "= 1" (detectado).</p>` : "<p class='rd-nota'>Cadastre um sensor e um atuador para criar automações.</p>"}</div>`;
    corpo.querySelectorAll("[data-alterna]").forEach(b => b.onclick = () => { const x = M.aparelho(rede, b.dataset.alterna), rg = M.ping(rede, d, c.ip, "tcp"); mandar(rg, true); x.on = !x.on; ctx.mudou(); aIot(); });
    corpo.querySelectorAll("[data-tira]").forEach(b => b.onclick = () => { srv.cfg.iot.regras.splice(+b.dataset.tira, 1); ctx.mudou(); aIot(); });
    const f = corpo.querySelector(".rd-regra");
    if (f) f.onsubmit = ev => { ev.preventDefault(); srv.cfg.iot.regras.push({ sensor: f.sensor.value, op: f.op.value, valor: Number(f.valor.value), acao: f.acao.value, alvo: f.alvo.value }); aplicarRegras(rede); ctx.mudou(); aIot(); };
  }
  function aMsg() {
    const caixa = d.cfg.caixa || [];
    corpo.innerHTML = `<form class="rd-form"><label>Para (nome ou IP)<input name="para" autocomplete="off"></label><label>Mensagem<input name="texto" maxlength="120" autocomplete="off"></label><button type="submit">Enviar</button></form>
      <h3>Recebidas</h3>${caixa.length ? caixa.map(m => `<div class="rd-item"><span><b>${esc(m.de)}</b><small>${esc(m.texto)}</small></span></div>`).join("") : "<p class='rd-nota'>Nada ainda.</p>"}`;
    corpo.querySelector("form").onsubmit = ev => {
      ev.preventDefault();
      const f = ev.target, nome = M.porNome(rede, f.para.value.trim()), para = nome ? M.interfacesIp(nome).find(i => !i.apipa)?.ip : f.para.value.trim();
      if (!para || !f.texto.value.trim()) return ctx.avisar("Informe o destino (com IP) e a mensagem.", "erro");
      const r = M.ping(rede, d, para, "tcp");
      mandar(r, !!r.ok);
      if (!r.ok) return ctx.avisar("Não enviada: " + r.erro, "erro");
      (r.alvo.cfg.caixa ||= []).unshift({ de: d.nome, texto: f.texto.value.trim() });
      r.alvo.cfg.caixa.length = Math.min(r.alvo.cfg.caixa.length, 10);
      f.texto.value = ""; ctx.avisar(`Mensagem entregue a ${r.alvo.nome}.`, "ok"); ctx.mudou();
    };
  }
  function aFirewall() {
    corpo.innerHTML = `<label class="rd-marca"><input type="checkbox" ${d.cfg.bloqueiaPing ? "checked" : ""}> Bloquear pedidos de ping que chegam</label><p class="rd-nota">Com o bloqueio, os outros não recebem resposta ao ping, mas páginas e serviços continuam funcionando.</p>`;
    corpo.querySelector("input").onchange = ev => { d.cfg.bloqueiaPing = ev.target.checked; ctx.mudou(); };
  }
  function aNotas() {
    corpo.innerHTML = `<textarea aria-label="Anotações" maxlength="2000" placeholder="Anote o plano de endereços, por exemplo…">${esc(d.cfg.notas)}</textarea>`;
    corpo.querySelector("textarea").oninput = ev => { d.cfg.notas = ev.target.value; ctx.gravar(); };
  }
  el.addEventListener("click", ev => {
    if (ev.target === el || ev.target.closest("[data-sair]")) return el.remove();
    if (ev.target.closest("[data-inicio]")) return inicio();
    const app = ev.target.closest("[data-app]");
    if (app) abrir(app.dataset.app);
  });
  inicio();
  if (appInicial) abrir(appInicial);
}
