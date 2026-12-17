// Laboratório de Redes: os terminais (computador e linha de comando de switch/roteador). Sem tela.
import { TIPOS, portasDe, ehDados, iface, configIp, gatewayDe, dnsDe, interfacesIp, ping, pedirIp, ipNum, maskOk, redeDe, macDe, aparelho, segmento, estadoCabo, resolver } from "./redes-motor.js";

const col = (t, n) => String(t).padEnd(n);
export function promptDe(d, ses) {
  if (ses.pede) return "Password:";
  if (ses.remoto) return promptDe(ses.remoto.d, ses.remoto.ses);
  if (!TIPOS[d.tipo].cli) return "C:\\>";
  const m = ses.modo || "user";
  return d.nome + (m === "user" ? ">" : m === "priv" ? "#" : `(config${m === "conf" ? "" : m === "if" ? "-if" : m === "vlan" ? "-vlan" : "-dhcp"})#`);
}
// → { linhas:[], animar?:[{caminho, ok}], limpar?, mudou? }
export function executar(rede, d, ses, texto) {
  if (!d.ligado) return { linhas: ["(o aparelho está desligado)"] };
  const t = texto.trim();
  if (ses.pede) { const p = ses.pede; delete ses.pede; return p(t); }
  if (!t) return { linhas: [] };
  if (TIPOS[d.tipo].cli) return cli(rede, d, ses, t);
  // cabo console: o computador vira o teclado do switch ou roteador
  if (ses.remoto) {
    const { d: alvo, ses: sub, telnet } = ses.remoto, ainda = telnet ? !!ping(rede, d, telnet, "tcp").ok : peloConsole(rede, d) === alvo;
    if (!ainda || t.toLowerCase() === "quit") { delete ses.remoto; return { linhas: [ainda ? "Sessão encerrada." : "A conexão com o equipamento caiu."] }; }
    return executar(rede, alvo, sub, t);
  }
  if (t.toLowerCase() === "console") {
    const alvo = peloConsole(rede, d);
    if (!alvo) return { linhas: ["Ligue o cabo console da porta serial deste computador à porta console de um switch ou roteador."] };
    ses.remoto = { d: alvo, ses: {} };
    return { linhas: [`Conectado ao console de ${alvo.nome}. Digite ? para ver os comandos e "quit" para sair.`] };
  }
  const tn = /^telnet\s+(\S+)$/i.exec(t);
  if (tn) {
    const r = ping(rede, d, tn[1], "tcp"), animar = r.caminho?.length > 1 ? [{ caminho: r.caminho, ok: !!r.ok }] : [];
    if (!r.ok) return { linhas: ["Não foi possível conectar.", "💡 " + r.erro], animar };
    if (r.alvo.tipo !== "roteador") return { linhas: [`${r.alvo.nome} não aceita Telnet.`], animar };
    if (!r.alvo.cfg.vty) return { linhas: ['Conexão recusada: no roteador, defina "line vty 0 4" e "password <senha>".'], animar };
    ses.pede = senha => {
      if (senha !== r.alvo.cfg.vty) return { linhas: ["% Senha incorreta."] };
      ses.remoto = { d: r.alvo, ses: {}, telnet: tn[1] };
      return { linhas: [...(r.alvo.cfg.banner ? [r.alvo.cfg.banner] : []), `Conectado a ${r.alvo.nome}. Digite "quit" para sair.`] };
    };
    return { linhas: [`Conectando em ${tn[1]}...`], animar, segredo: true };
  }
  return host(rede, d, t);
}
function peloConsole(rede, d) {
  const l = rede.lig.find(x => x.cabo === "console" && (x.a[0] === d.id || x.b[0] === d.id));
  return l ? aparelho(rede, l.a[0] === d.id ? l.b[0] : l.a[0]) : null;
}

function fazerPing(rede, d, destino) {
  if (!destino) return { linhas: ["Uso: ping <endereço ou nome>"] };
  const r = ping(rede, d, destino), animar = r.caminho?.length > 1 ? [{ caminho: r.caminho, ok: !!r.ok }] : [];
  if (!r.ok) return { linhas: [`Disparando contra ${destino}...`, "Esgotado o tempo limite do pedido.", "Pacotes: enviados = 4, recebidos = 0, perdidos = 4", "💡 " + r.erro], animar, erro: r.erro };
  const ttl = 64 - r.saltos.filter((s, i) => i < r.saltos.length - 1).length;
  return { linhas: [`Disparando contra ${destino}${destino !== r.ip ? ` [${r.ip}]` : ""}:`, ...[1, 2, 3, 4].map(i => `Resposta de ${r.ip}: bytes=32 tempo=${i + r.saltos.length}ms TTL=${ttl}`), "Pacotes: enviados = 4, recebidos = 4, perdidos = 0"], animar, ok: true };
}

const AJUDA_HOST = ["ipconfig [/all] [/renew] [/release]   endereço deste aparelho", "ping <ip ou nome>        testa a comunicação", "tracert <ip ou nome>     mostra os saltos até o destino",
  "arp -a                   quem está na sua rede", "nslookup <nome>          pergunta o IP ao DNS", "navegar <ip ou nome>     abre a página web", "console                  configura um switch/roteador pelo cabo console", "telnet <ip>              acessa um roteador pela rede", "cls                      limpa a tela"];
function host(rede, d, t) {
  const [cmd, ...a] = t.split(/\s+/), c = cmd.toLowerCase();
  const portas = portasDe(d).filter(ehDados);
  if (c === "help" || c === "ajuda" || c === "?") return { linhas: AJUDA_HOST };
  if (c === "cls" || c === "clear") return { linhas: [], limpar: true };
  if (c === "ipconfig") {
    const op = (a[0] || "").toLowerCase();
    if (op === "/renew") {
      const r = portas.filter(p => iface(d, p).dhcp).map(p => [p, pedirIp(rede, d, p)]);
      if (!r.length) return { linhas: ["Nenhuma interface usa DHCP. Ligue o DHCP na aba Configurar."] };
      return { linhas: r.map(([p, x]) => x.ok ? `${p}: recebeu ${x.lease.ip} de ${x.lease.de}` : `${p}: ${x.erro}`), animar: r.filter(([, x]) => x.ok).map(([, x]) => ({ caminho: x.caminho, ok: true })), mudou: true };
    }
    if (op === "/release") { portas.forEach(p => delete iface(d, p).lease); return { linhas: ["Endereços liberados."], mudou: true }; }
    const L = [];
    for (const p of portas) {
      const k = configIp(d, p);
      L.push(`Adaptador ${p}:`);
      if (op === "/all") L.push(`   Endereço físico (MAC) . : ${macDe(d, p)}`, `   DHCP habilitado . . . . : ${iface(d, p).dhcp ? "Sim" : "Não"}`);
      L.push(`   Endereço IPv4 . . . . . : ${k ? k.ip + (k.apipa ? "  (automático: sem DHCP)" : "") : "(sem endereço)"}`, `   Máscara de sub-rede . . : ${k?.mask || ""}`);
    }
    L.push(`Gateway padrão . . . . . . : ${gatewayDe(d)}`);
    if (op === "/all") L.push(`Servidor DNS . . . . . . . : ${dnsDe(d)}`);
    return { linhas: L };
  }
  if (c === "ping") return fazerPing(rede, d, a[0]);
  if (c === "tracert" || c === "traceroute") {
    if (!a[0]) return { linhas: ["Uso: tracert <endereço ou nome>"] };
    const r = ping(rede, d, a[0]);
    const L = [`Rastreando a rota até ${a[0]}:`, ...(r.saltos || []).map((s, i) => `  ${i + 1}   ${col(s.ip, 16)} ${aparelho(rede, s.id).nome}`)];
    L.push(r.ok ? "Rastreamento concluído." : `  *   ${r.erro}`);
    return { linhas: L, animar: r.caminho?.length > 1 ? [{ caminho: r.caminho, ok: !!r.ok }] : [] };
  }
  if (c === "arp") {
    const L = ["  Endereço IP        Endereço físico"];
    for (const i of interfacesIp(d)) for (const s of segmento(rede, d.id, i.porta)) { const x = aparelho(rede, s.id), k = configIp(x, s.porta); if (k && !k.apipa) L.push(`  ${col(k.ip, 18)} ${macDe(x, s.porta)}`); }
    return { linhas: L.length > 1 ? L : ["Nenhum vizinho encontrado."] };
  }
  if (c === "nslookup") { const r = resolver(rede, d, a[0] || ""); return { linhas: r.erro ? [r.erro] : [`Servidor: ${dnsDe(d)}`, `Nome: ${a[0]}`, `Endereço: ${r.ip}`] }; }
  if (c === "navegar" || c === "curl" || c === "web") {
    if (!a[0]) return { linhas: ["Uso: navegar <endereço ou nome>"] };
    const alvo = a[0].replace(/^https?:\/\//, "").replace(/\/$/, ""), r = ping(rede, d, alvo);
    if (!r.ok) return { linhas: ["Não foi possível abrir a página.", "💡 " + r.erro], animar: r.caminho?.length > 1 ? [{ caminho: r.caminho, ok: false }] : [] };
    const pagina = r.alvo.tipo === "internet" ? "Bem-vindo à Internet! 🌎" : r.alvo.cfg.web?.ativo ? r.alvo.cfg.web.texto : null;
    return { linhas: pagina == null ? [`${alvo} respondeu, mas não tem serviço web ligado.`] : ["┌─ " + alvo, "│ " + pagina, "└─ 200 OK"], animar: [{ caminho: r.caminho, ok: true }], ok: pagina != null, pagina: pagina != null ? alvo : "" };
  }
  return { linhas: [`'${cmd}' não é reconhecido. Digite help para ver os comandos.`] };
}

/* ---------- linha de comando de switch e roteador (aceita abreviações) ---------- */
const bate = (dito, cheio, min = 1) => dito && dito.length >= min && cheio.startsWith(dito);
function nomePorta(d, txt) {
  const m = /^([a-z]+)\s*(\d+(?:\/\d+)?)$/i.exec(txt.replace(/\s+/g, ""));
  if (!m) return null;
  const tipo = m[1].toLowerCase(), num = m[2];
  const pref = "gigabitethernet".startsWith(tipo) ? "g" : "fastethernet".startsWith(tipo) ? "f" : tipo === "sfp" ? "sfp" : null;
  if (!pref) return null;
  const p = pref === "sfp" ? "sfp" + num : pref + num;
  return portasDe(d).includes(p) ? p : null;
}
const AJUDA_CLI = {
  user: ["enable                     entra no modo privilegiado", "ping <ip>"],
  priv: ["configure terminal         entra na configuração", "show ip interface brief", "show running-config", "show ip route", "show vlan brief", "show mac address-table", "write memory", "ping <ip>", "disable"],
  vty: ["password <senha>", "exit / end"],
  conf: ["hostname <nome>", "enable secret <senha>", "line vty 0 4               acesso por Telnet", "banner motd <texto>", "interface <porta>          ex.: int g0/0  ou  int f0/1", "ip route <rede> <máscara> <próximo salto>", "ip dhcp pool <nome>", "vlan <número>", "end"],
  if: ["ip address <ip> <máscara>   (roteador)", "no shutdown / shutdown", "switchport mode access|trunk   (switch)", "switchport access vlan <n>     (switch)", "exit / end"],
  vlan: ["name <nome>", "exit / end"],
  dhcp: ["network <rede> <máscara>", "default-router <ip>", "dns-server <ip>", "exit / end"]
};
function cli(rede, d, ses, t) {
  const m = ses.modo ||= "user", a = t.split(/\s+/), w = a.map(x => x.toLowerCase());
  const ok = (extra = {}) => ({ linhas: [], mudou: true, ...extra });
  const erro = msg => ({ linhas: [msg || "% Comando inválido neste modo. Digite ? para ver os comandos."] });
  const sw = d.tipo === "switch";
  if (t === "?" || w[0] === "help") return { linhas: AJUDA_CLI[m] };
  if (w[0] === "cls" || w[0] === "clear") return { linhas: [], limpar: true };
  if (bate(w[0], "exit", 2)) { ses.modo = m === "conf" ? "priv" : ["if", "vlan", "dhcp", "vty"].includes(m) ? "conf" : "user"; return { linhas: [] }; }
  if (w[0] === "end") { if (m !== "user") ses.modo = "priv"; return { linhas: [] }; }
  if (m === "user") {
    if (bate(w[0], "enable", 2)) {
      if (!d.cfg.segredo) { ses.modo = "priv"; return { linhas: [] }; }
      ses.pede = senha => { if (senha !== d.cfg.segredo) return { linhas: ["% Senha incorreta."] }; ses.modo = "priv"; return { linhas: [] }; };
      return { linhas: [] };
    }
    if (w[0] === "ping") return fazerPing(rede, d, a[1]);
    return erro();
  }
  if (bate(w[0], "do", 2) && m !== "priv") return cli(rede, d, { modo: "priv" }, a.slice(1).join(" "));
  if (m === "priv") {
    if (bate(w[0], "disable", 4)) { ses.modo = "user"; return { linhas: [] }; }
    if (bate(w[0], "configure", 4) && bate(w[1] || "", "terminal")) { ses.modo = "conf"; return { linhas: ["Modo de configuração. Termine com \"end\"."] }; }
    if (w[0] === "ping") return fazerPing(rede, d, a[1]);
    if ((bate(w[0], "write", 2)) || (w[0] === "copy" && bate(w[1] || "", "running-config", 3))) return { linhas: ["Configuração salva. ✔"] };
    if (bate(w[0], "show", 2)) return show(rede, d, w.slice(1));
    return erro();
  }
  // a partir daqui, modos de configuração: os comandos globais valem em qualquer submodo
  if (bate(w[0], "hostname", 4)) {
    const n = a[1];
    if (!n || !/^[\w-]{1,15}$/.test(n)) return erro("% Use um nome sem espaços, até 15 letras.");
    if (rede.dev.some(x => x !== d && x.nome.toLowerCase() === n.toLowerCase())) return erro("% Já existe um aparelho com esse nome.");
    d.nome = n; return ok();
  }
  if (bate(w[0], "enable", 2) && w[1] === "secret") { if (!a[2]) return erro("% Uso: enable secret <senha>"); d.cfg.segredo = a[2]; return ok(); }
  if (w[0] === "banner" && w[1] === "motd") { d.cfg.banner = a.slice(2).join(" ").replace(/^[#"]+|[#"]+$/g, ""); return ok(); }
  if (w[0] === "line" && w[1] === "vty" && !sw) { ses.modo = "vty"; return { linhas: [] }; }
  if (m === "vty") { if (w[0] === "password") { if (!a[1]) return erro("% Uso: password <senha>"); d.cfg.vty = a[1]; return ok(); } if (w[0] === "login") return ok(); return erro(); }
  if (bate(w[0], "interface", 3)) {
    const p = nomePorta(d, a.slice(1).join(""));
    if (!p) return erro(`% Porta inexistente. Portas: ${portasDe(d).filter(ehDados).join(", ")}`);
    ses.modo = "if"; ses.porta = p; return { linhas: [] };
  }
  if (w[0] === "vlan" && sw) {
    const n = +a[1];
    if (!(n >= 1 && n <= 4094)) return erro("% VLAN de 1 a 4094.");
    d.cfg.vlans[n] ??= "VLAN" + String(n).padStart(4, "0"); ses.modo = "vlan"; ses.vlan = n; return ok();
  }
  if (w[0] === "ip" && w[1] === "route" && !sw) {
    const [, , r, k, via] = a;
    if (ipNum(r) == null || !maskOk(k) || ipNum(via) == null) return erro("% Uso: ip route <rede> <máscara> <próximo salto>");
    d.cfg.rotas = d.cfg.rotas.filter(x => !(x.rede === r && x.mask === k)); d.cfg.rotas.push({ rede: redeDe(r, k), mask: k, via }); return ok();
  }
  if (w[0] === "no" && w[1] === "ip" && w[2] === "route") { d.cfg.rotas = d.cfg.rotas.filter(x => !(x.rede === a[3] && x.mask === a[4])); return ok(); }
  if (w[0] === "ip" && w[1] === "dhcp" && w[2] === "pool" && !sw) {
    if (!a[3]) return erro("% Informe o nome do pool.");
    d.cfg.pools[a[3]] ??= {}; ses.modo = "dhcp"; ses.pool = a[3]; return ok();
  }
  if (m === "vlan" && w[0] === "name") { if (!a[1]) return erro("% Informe o nome."); d.cfg.vlans[ses.vlan] = a[1]; return ok(); }
  if (m === "dhcp") {
    const p = d.cfg.pools[ses.pool];
    if (w[0] === "network") { if (ipNum(a[1]) == null || !maskOk(a[2])) return erro("% Uso: network <rede> <máscara>"); p.rede = redeDe(a[1], a[2]); p.mask = a[2]; return ok(); }
    if (bate(w[0], "default-router", 3)) { if (ipNum(a[1]) == null) return erro("% IP inválido."); p.gw = a[1]; return ok(); }
    if (bate(w[0], "dns-server", 3)) { if (ipNum(a[1]) == null) return erro("% IP inválido."); p.dns = a[1]; return ok(); }
    return erro();
  }
  if (m === "if") {
    const c = iface(d, ses.porta), no = w[0] === "no", r = no ? w.slice(1) : w;
    if (bate(r[0] || "", "description", 4)) { c.descricao = no ? "" : a.slice(1).join(" "); return ok(); }
    if (bate(r[0] || "", "shutdown", 2)) { c.up = no; return ok({ linhas: [`Porta ${ses.porta} ${no ? "ativada" : "desativada"}.`] }); }
    if (!sw && r[0] === "ip" && bate(r[1] || "", "address", 3)) {
      if (no) { delete c.ip; delete c.mask; return ok(); }
      const [, , ip, k] = a;
      if (ipNum(ip) == null || !maskOk(k)) return erro("% Uso: ip address <ip> <máscara>   ex.: ip address 192.168.1.1 255.255.255.0");
      const base = ipNum(redeDe(ip, k)), fim = base + ((~ipNum(k)) >>> 0);
      if (ipNum(k) < 0xfffffffe && (ipNum(ip) === base || ipNum(ip) === fim)) return erro("% Esse é o endereço da rede ou o de broadcast: escolha outro.");
      c.ip = ip; c.mask = k; return ok();
    }
    if (sw && bate(r[0] || "", "switchport", 2)) {
      if (bate(r[1] || "", "mode", 2)) { if (bate(r[2] || "", "trunk", 2)) c.modo = "trunk"; else if (bate(r[2] || "", "access", 2)) c.modo = "access"; else return erro("% Use: switchport mode access | trunk"); return ok(); }
      if (bate(r[1] || "", "access", 2) && r[2] === "vlan") {
        const n = +r[3];
        if (!(n >= 1 && n <= 4094)) return erro("% VLAN de 1 a 4094.");
        const nova = !d.cfg.vlans[n];
        d.cfg.vlans[n] ??= "VLAN" + String(n).padStart(4, "0"); c.vlan = n; c.modo = "access";
        return ok({ linhas: nova ? [`% A VLAN ${n} não existia: foi criada.`] : [] });
      }
    }
    return erro();
  }
  return erro();
}
function show(rede, d, w) {
  const sw = d.tipo === "switch", portas = portasDe(d).filter(ehDados);
  const sinal = p => { const l = rede.lig.find(x => (x.a[0] === d.id && x.a[1] === p) || (x.b[0] === d.id && x.b[1] === p)); return !!l && estadoCabo(rede, l).ok; };
  if (w[0] === "ip" && bate(w[1] || "", "interface", 3)) return { linhas: [col("Interface", 10) + col("IP", 18) + col("Status", 24) + "Protocolo", ...portas.map(p => { const c = iface(d, p); return col(p, 10) + col(c.ip || "não definido", 18) + col(c.up === false ? "administratively down" : "up", 24) + (sinal(p) ? "up" : "down"); })] };
  if (w[0] === "ip" && bate(w[1] || "", "route", 2) && !sw) return { linhas: ["C = conectada   S = estática", ...interfacesIp(d).map(i => `C  ${redeDe(i.ip, i.mask)} ${i.mask} em ${i.porta}`), ...d.cfg.rotas.map(r => `S  ${r.rede} ${r.mask} via ${r.via}`)] };
  if (w[0] === "vlan" && sw) return { linhas: [col("VLAN", 6) + col("Nome", 16) + "Portas", ...Object.entries(d.cfg.vlans).map(([n, nome]) => col(n, 6) + col(nome, 16) + portas.filter(p => iface(d, p).modo !== "trunk" && iface(d, p).vlan === +n).join(", ")), "Trunk: " + (portas.filter(p => iface(d, p).modo === "trunk").join(", ") || "nenhuma")] };
  if (w[0] === "mac" && sw) {
    const L = [col("VLAN", 6) + col("MAC", 22) + "Porta"];
    for (const p of portas) for (const s of segmentoDaPorta(rede, d, p)) L.push(col(iface(d, p).vlan, 6) + col(macDe(aparelho(rede, s[0]), s[1]), 22) + p);
    return { linhas: L };
  }
  if (bate(w[0] || "", "version", 3)) return { linhas: [`${d.nome} · ${TIPOS[d.tipo].nome} do Laboratório de Redes`, `Portas: ${portas.join(", ")}`] };
  if (bate(w[0] || "", "running-config", 3)) {
    const L = ["!", `hostname ${d.nome}`, "!"];
    if (sw) for (const [n, nome] of Object.entries(d.cfg.vlans)) if (n !== "1") L.push(`vlan ${n}`, ` name ${nome}`);
    for (const p of portas) { const c = iface(d, p); L.push(`interface ${p}`); if (c.descricao) L.push(` description ${c.descricao}`); if (sw) { L.push(` switchport mode ${c.modo}`); if (c.modo === "access" && c.vlan !== 1) L.push(` switchport access vlan ${c.vlan}`); } else L.push(c.ip ? ` ip address ${c.ip} ${c.mask}` : " no ip address"); if (c.up === false) L.push(" shutdown"); }
    for (const [n, p] of Object.entries(d.cfg.pools || {})) L.push("!", `ip dhcp pool ${n}`, ` network ${p.rede || "?"} ${p.mask || ""}`, ...(p.gw ? [` default-router ${p.gw}`] : []), ...(p.dns ? [` dns-server ${p.dns}`] : []));
    for (const r of d.cfg.rotas || []) L.push(`ip route ${r.rede} ${r.mask} ${r.via}`);
    if (d.cfg.vty) L.push("!", "line vty 0 4", ` password ${d.cfg.vty}`, " login");
    return { linhas: [...L, "end"] };
  }
  return { linhas: ["% Tente: show ip interface brief | running-config | " + (sw ? "vlan brief | mac address-table" : "ip route")] };
}
// aparelhos finais atrás de uma porta do switch (para a tabela MAC)
function segmentoDaPorta(rede, d, p) {
  const l = rede.lig.find(x => (x.a[0] === d.id && x.a[1] === p) || (x.b[0] === d.id && x.b[1] === p));
  if (!l || !estadoCabo(rede, l).ok) return [];
  const [id, porta] = l.a[0] === d.id && l.a[1] === p ? l.b : l.a;
  if (!TIPOS[aparelho(rede, id).tipo].l2) return [[id, porta]];
  return segmento(rede, id, porta).filter(s => s.id !== d.id).map(s => [s.id, s.porta]);
}
