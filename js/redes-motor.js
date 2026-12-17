// Laboratório de Redes: a "física" da rede, sem nada de tela (testável no Node).
// Rede = { v:1, dev:[aparelho], lig:[cabo] }. Aparelho = { id, tipo, nome, x, y, ligado, mods:[], cfg:{} }.
// Cabo = { a:[id, porta], b:[id, porta], cabo:"direto"|"cruzado"|"fibra"|"console" }.

export const TIPOS = {
  pc: { nome: "Computador", prefixo: "PC", portas: ["eth0", "serial"], slots: 1, host: true, mdi: "mdi" },
  notebook: { nome: "Notebook", prefixo: "Note", portas: ["eth0", "serial", "wifi0"], slots: 1, host: true, mdi: "mdi" },
  celular: { nome: "Celular", prefixo: "Cel", portas: ["wifi0"], slots: 0, host: true, mdi: "mdi" },
  impressora: { nome: "Impressora", prefixo: "Imp", portas: ["eth0"], slots: 0, host: true, mdi: "mdi" },
  servidor: { nome: "Servidor", prefixo: "Srv", portas: ["eth0"], slots: 2, host: true, mdi: "mdi" },
  switch: { nome: "Switch", prefixo: "SW", portas: ["f0/1", "f0/2", "f0/3", "f0/4", "f0/5", "f0/6", "f0/7", "f0/8", "console"], slots: 1, cli: true, l2: true, mdi: "mdix" },
  roteador: { nome: "Roteador", prefixo: "R", portas: ["g0/0", "g0/1", "console"], slots: 2, cli: true, mdi: "mdi" },
  ap: { nome: "Roteador Wi-Fi (AP)", prefixo: "AP", portas: ["eth0", "radio"], slots: 0, l2: true, mdi: "mdix" },
  internet: { nome: "Internet", prefixo: "Internet", portas: ["wan"], slots: 0, mdi: "mdix" }
};
// aparelhos IoT: atuadores ligam e desligam; sensores medem
Object.assign(TIPOS, Object.fromEntries([
  ["lampada", "Lâmpada", "Lamp", "atuador"], ["ventilador", "Ventilador", "Vent", "atuador"], ["porta", "Fechadura", "Porta", "atuador"],
  ["sirene", "Sirene", "Sirene", "atuador"], ["irrigador", "Irrigador", "Irrig", "atuador"],
  ["sensor_temp", "Sensor de temperatura", "Temp", "sensor"], ["sensor_mov", "Sensor de presença", "Mov", "sensor"], ["sensor_fumaca", "Sensor de fumaça", "Fumaca", "sensor"]
].map(([k, nome, prefixo, iot]) => [k, { nome, prefixo, portas: ["eth0", "wifi0"], slots: 0, host: true, mdi: "mdi", iot }])));
export const MODULOS = {
  nic: { nome: "Placa de rede Gigabit", porta: "eth", serve: ["pc", "notebook", "servidor"], texto: "Mais uma porta de cabo de rede." },
  wifi: { nome: "Placa Wi-Fi", porta: "wifi", serve: ["pc", "servidor"], texto: "Permite entrar numa rede sem fio." },
  fibra: { nome: "Módulo de fibra (SFP)", porta: "sfp", serve: ["switch", "roteador", "servidor"], texto: "Porta de fibra óptica, para longas distâncias." },
  geth: { nome: "Placa com porta Gigabit", porta: "g", serve: ["roteador"], texto: "Mais uma interface para outra rede." }
};
export const CABOS = {
  direto: { nome: "Cabo direto", dica: "Liga aparelhos diferentes: computador ↔ switch, roteador ↔ switch." },
  cruzado: { nome: "Cabo cruzado", dica: "Liga aparelhos parecidos: computador ↔ computador, switch ↔ switch, computador ↔ roteador." },
  fibra: { nome: "Fibra óptica", dica: "Só entre duas portas SFP (instale o módulo de fibra)." },
  console: { nome: "Cabo console", dica: "Da porta serial do computador à porta console do switch ou roteador, para configurar." }
};
export const BANDAS = { "2.4": { nome: "2,4 GHz (vai mais longe)", fator: 1 }, "5": { nome: "5 GHz (mais rápida, alcance menor)", fator: .65 } };
export const alcanceDe = ap => Math.round((Number(ap.cfg.alcance) || 240) * (BANDAS[ap.cfg.banda]?.fator || 1));
// força do sinal de 0 a 4 barras
export const barras = (d, ap) => { const x = Math.hypot(d.x - ap.x, d.y - ap.y) / alcanceDe(ap); return x > 1 ? 0 : x > .8 ? 1 : x > .6 ? 2 : x > .35 ? 3 : 4; };

export function novaRede() { return { v: 1, dev: [], lig: [] }; }
export function lerRede(valor) {
  try { const o = typeof valor === "string" ? JSON.parse(valor) : valor; if (o?.v === 1 && Array.isArray(o.dev) && Array.isArray(o.lig)) return o; } catch { /* vazio */ }
  return novaRede();
}
export function portasDe(d) {
  const p = [...TIPOS[d.tipo].portas];
  for (const m of d.mods || []) {
    if (!m) continue;
    const base = MODULOS[m].porta;
    let n = base === "g" ? 2 : base === "eth" ? 1 : 0, nome;
    do { nome = base === "g" ? "g0/" + n : base + n; n++; } while (p.includes(nome));
    p.push(nome);
  }
  return p;
}
export const ehSemFio = porta => porta === "radio" || porta.startsWith("wifi");
export const ehDados = porta => porta !== "serial" && porta !== "console";

export function novoAparelho(rede, tipo, x = 100, y = 100) {
  const T = TIPOS[tipo];
  let n = 1, nome;
  do { nome = tipo === "internet" ? (n === 1 ? "Internet" : "Internet" + n) : T.prefixo + n; n++; } while (rede.dev.some(d => d.nome === nome));
  let i = 1; while (rede.dev.some(d => d.id === "d" + i)) i++;
  const d = { id: "d" + i, tipo, nome, x: Math.round(x), y: Math.round(y), ligado: true, mods: Array(T.slots).fill(""), cfg: { if: {} } };
  if (tipo === "ap") Object.assign(d.cfg, { ssid: "SENAI-" + (n - 1), senha: "", canal: 6, banda: "2.4", alcance: 240 });
  if (T.iot) { d.cfg.iot = { servidor: "", usuario: "admin", senha: "admin" }; if (T.iot === "atuador") d.on = false; else d.valor = tipo === "sensor_temp" ? 22 : 0; }
  if (tipo === "servidor") Object.assign(d.cfg, { dhcp: { ativo: false, inicio: "192.168.1.100", fim: "192.168.1.200", mask: "255.255.255.0", gw: "", dns: "" }, dns: { ativo: false, registros: [] }, web: { ativo: true, texto: "Página do servidor " + nome }, iot: { ativo: false, usuario: "admin", senha: "admin", regras: [] } });
  if (d.cfg && TIPOS[tipo].cli) Object.assign(d.cfg, { rotas: [], vlans: tipo === "switch" ? { 1: "default" } : undefined, pools: {} });
  rede.dev.push(d);
  return d;
}
export const aparelho = (rede, id) => rede.dev.find(d => d.id === id);
export const porNome = (rede, nome) => rede.dev.find(d => d.nome.toLowerCase() === String(nome).toLowerCase());
export function iface(d, porta) {
  d.cfg.if ??= {};
  return d.cfg.if[porta] ??= d.tipo === "roteador" ? { up: false } : d.tipo === "switch" ? { up: true, modo: "access", vlan: 1 } : { up: true };
}
export const portaLivre = (rede, id, porta) => !rede.lig.some(l => (l.a[0] === id && l.a[1] === porta) || (l.b[0] === id && l.b[1] === porta));

export function removerAparelho(rede, id) {
  rede.dev = rede.dev.filter(d => d.id !== id);
  rede.lig = rede.lig.filter(l => l.a[0] !== id && l.b[0] !== id);
}
export function conectar(rede, a, b, cabo) {
  if (a[0] === b[0]) return { erro: "Os dois lados estão no mesmo aparelho." };
  for (const [id, p] of [a, b]) {
    if (ehSemFio(p)) return { erro: "Porta sem fio não recebe cabo: configure o nome da rede (SSID) no aparelho." };
    if (!portaLivre(rede, id, p)) return { erro: `A porta ${p} de ${aparelho(rede, id).nome} já está ocupada.` };
  }
  const fib = p => p.startsWith("sfp"), con = p => !ehDados(p);
  if (cabo === "console") { if (!(con(a[1]) && con(b[1]) && a[1] !== b[1])) return { erro: "O cabo console vai da porta serial do computador à porta console." }; }
  else if (con(a[1]) || con(b[1])) return { erro: "Essa porta é de configuração: só aceita o cabo console." };
  else if (cabo === "fibra") { if (!(fib(a[1]) && fib(b[1]))) return { erro: "A fibra só encaixa entre duas portas SFP." }; }
  else if (fib(a[1]) || fib(b[1])) return { erro: "Porta SFP é de fibra óptica." };
  rede.lig.push({ a: [...a], b: [...b], cabo });
  return { ok: true };
}
export function desconectar(rede, indice) { rede.lig.splice(indice, 1); }

/* Situação de um cabo: ok = há sinal (LED verde) */
export function estadoCabo(rede, l) {
  const [A, B] = [aparelho(rede, l.a[0]), aparelho(rede, l.b[0])];
  if (!A || !B) return { ok: false, motivo: "cabo solto" };
  for (const d of [A, B]) if (!d.ligado) return { ok: false, motivo: `${d.nome} está desligado` };
  if (l.cabo === "console") return { ok: true };
  for (const [d, p] of [[A, l.a[1]], [B, l.b[1]]]) if (iface(d, p).up === false) return { ok: false, motivo: `a porta ${p} de ${d.nome} está desativada (use "no shutdown")` };
  if (l.cabo !== "fibra") {
    const certo = TIPOS[A.tipo].mdi === TIPOS[B.tipo].mdi ? "cruzado" : "direto";
    if (l.cabo !== certo) return { ok: false, motivo: `entre ${A.nome} e ${B.nome} o cabo certo é o ${certo}` };
  }
  return { ok: true };
}
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function apDoCliente(rede, d, porta) {
  const c = iface(d, porta);
  if (!d.ligado || !c.ssid) return null;
  return rede.dev.filter(a => a.tipo === "ap" && a.ligado && a.cfg.ssid === c.ssid && (a.cfg.senha || "") === (c.senha || "") && distancia(a, d) <= alcanceDe(a))
    .sort((x, y) => distancia(x, d) - distancia(y, d))[0] || null;
}
// vizinhos diretos de uma porta: pelo cabo ou pelo ar
function vizinhos(rede, id, porta) {
  const d = aparelho(rede, id), r = [];
  if (porta === "radio") {
    for (const c of rede.dev) for (const p of portasDe(c)) if (p.startsWith("wifi") && apDoCliente(rede, c, p)?.id === id) r.push([c.id, p]);
  } else if (porta.startsWith("wifi")) {
    const a = apDoCliente(rede, d, porta);
    if (a) r.push([a.id, "radio"]);
  } else {
    for (const l of rede.lig) {
      if (l.cabo === "console" || !estadoCabo(rede, l).ok) continue;
      if (l.a[0] === id && l.a[1] === porta) r.push(l.b);
      else if (l.b[0] === id && l.b[1] === porta) r.push(l.a);
    }
  }
  return r;
}
/* Camada 2: a partir de uma porta, todas as interfaces que recebem o quadro (passando por switches e APs, respeitando VLAN). */
export function segmento(rede, id, porta) {
  const achados = [], visto = new Set(), fila = [];
  const sair = (de, p, tag, caminho) => { for (const [v, pv] of vizinhos(rede, de, p)) fila.push([v, pv, tag, [...caminho, v]]); };
  if (!aparelho(rede, id)?.ligado) return achados;
  sair(id, porta, null, [id]);
  while (fila.length) {
    const [v, pv, tag, caminho] = fila.shift();
    const d = aparelho(rede, v), T = TIPOS[d.tipo];
    if (!T.l2) {
      if (v !== id || pv !== porta) { if (!achados.some(a => a.id === v && a.porta === pv)) achados.push({ id: v, porta: pv, caminho }); }
      continue;
    }
    let vlan = tag ?? 1;
    if (d.tipo === "switch") { const c = iface(d, pv); if (c.modo !== "trunk") { if (tag != null && tag !== c.vlan) continue; vlan = c.vlan; } }
    const chave = v + "|" + vlan;
    if (visto.has(chave)) continue;
    visto.add(chave);
    for (const p of portasDe(d)) {
      if (p === pv && p !== "radio") continue;
      if (!ehDados(p)) continue;
      if (d.tipo === "switch") {
        const c = iface(d, p);
        if (c.modo === "trunk") sair(v, p, vlan, caminho);
        else if (c.vlan === vlan) sair(v, p, null, caminho);
      } else sair(v, p, tag, caminho);
    }
  }
  return achados;
}

/* ---------- IP ---------- */
export function ipNum(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || "").trim());
  if (!m || m.slice(1).some(x => +x > 255)) return null;
  return ((+m[1] << 24) | (+m[2] << 16) | (+m[3] << 8) | +m[4]) >>> 0;
}
export const numIp = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
export function maskOk(mask) { const n = ipNum(mask); if (n == null) return false; const inv = ~n >>> 0; return (inv & (inv + 1)) === 0; }
export const mesmaRede = (a, b, mask) => { const [x, y, m] = [ipNum(a), ipNum(b), ipNum(mask)]; return x != null && y != null && m != null && ((x & m) >>> 0) === ((y & m) >>> 0); };
export const redeDe = (ip, mask) => numIp((ipNum(ip) & ipNum(mask)) >>> 0);
export const macDe = (d, porta) => { let h = 2166136261; for (const c of d.id + porta) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return "02:" + [0, 8, 16, 24].map(s => ((h >>> s) & 255).toString(16).padStart(2, "0")).join(":") + ":0a"; };

export const NUVEM = { ip: "200.0.0.1", mask: "255.255.255.252", publico: "8.8.8.8", site: "internet.com" };
export function configIp(d, porta) {
  if (d.tipo === "internet") return { ip: NUVEM.ip, mask: NUVEM.mask };
  const c = iface(d, porta);
  if (c.dhcp) return c.lease ? { ip: c.lease.ip, mask: c.lease.mask } : { ip: "169.254." + (ipNum(d.id.slice(1) + ".0.0.0") >>> 24) + ".10", mask: "255.255.0.0", apipa: true };
  return c.ip && c.mask ? { ip: c.ip, mask: c.mask } : null;
}
export function gatewayDe(d) { const p = portasDe(d).find(x => ehDados(x) && iface(d, x).dhcp && iface(d, x).lease?.gw); return p ? iface(d, p).lease.gw : d.cfg.gw || ""; }
export function dnsDe(d) { const p = portasDe(d).find(x => ehDados(x) && iface(d, x).dhcp && iface(d, x).lease?.dns); return p ? iface(d, p).lease.dns : d.cfg.dns || ""; }
export function interfacesIp(d) {
  if (!d.ligado) return [];
  return portasDe(d).filter(p => ehDados(p) && p !== "radio" && !TIPOS[d.tipo].l2 && iface(d, p).up !== false)
    .map(p => ({ porta: p, ...configIp(d, p) })).filter(i => i.ip);
}
export function temIp(d, ip) { return interfacesIp(d).some(i => i.ip === ip) || (d.tipo === "internet" && d.ligado && ip === NUVEM.publico); }
export function donoDoIp(rede, ip) { return rede.dev.find(d => temIp(d, ip)); }

// por onde o aparelho manda um pacote para "destino"
function rota(rede, d, destino) {
  const ifs = interfacesIp(d);
  const direta = ifs.filter(i => mesmaRede(i.ip, destino, i.mask))[0];
  if (direta && (d.tipo === "roteador" || d.tipo === "internet" || vizinhoUp(rede, d, direta.porta))) return { porta: direta.porta, prox: destino };
  if (d.tipo === "roteador") {
    const r = (d.cfg.rotas || []).filter(x => mesmaRede(x.rede, destino, x.mask)).sort((a, b) => ipNum(b.mask) - ipNum(a.mask))[0];
    if (!r) return { erro: `${d.nome} não tem rota para ${destino} (crie com "ip route").` };
    const s = ifs.find(i => mesmaRede(i.ip, r.via, i.mask));
    return s ? { porta: s.porta, prox: r.via } : { erro: `${d.nome}: o próximo salto ${r.via} não está numa rede ligada a ele.` };
  }
  if (d.tipo === "internet") {   // o provedor devolve o pacote a quem estiver ligado nele
    const v = segmento(rede, d.id, "wan")[0], c = v && configIp(aparelho(rede, v.id), v.porta);
    return c ? { porta: "wan", prox: c.ip } : { erro: "A Internet não tem caminho de volta." };
  }
  if (!ifs.length) return { erro: `${d.nome} não tem endereço IP (ou está sem conexão).` };
  const gw = gatewayDe(d);
  if (!gw) return { erro: `${destino} está em outra rede e ${d.nome} não tem gateway padrão.` };
  const s = ifs.find(i => mesmaRede(i.ip, gw, i.mask));
  return s ? { porta: s.porta, prox: gw } : { erro: `O gateway ${gw} não está na mesma rede de ${d.nome}.` };
}
const vizinhoUp = (rede, d, porta) => vizinhos(rede, d.id, porta).length > 0;

// um sentido do pacote: devolve o caminho (ids) ou o erro, e os aparelhos L3 atravessados
export function entregar(rede, origem, destino) {
  let d = origem;
  const caminho = [d.id], saltos = [];
  if (temIp(d, destino)) return { ok: true, caminho, saltos, alvo: d };
  for (let ttl = 0; ttl < 12; ttl++) {
    const r = rota(rede, d, destino);
    if (r.erro) return { erro: r.erro, caminho, saltos, parou: d.id };
    const seg = segmento(rede, d.id, r.porta);
    if (!seg.length) return { erro: `${d.nome}: sem sinal na porta ${r.porta}. ${porQueSemSinal(rede, d, r.porta)}`, caminho, saltos, parou: d.id };
    const prox = seg.find(s => { const x = aparelho(rede, s.id); const c = x.ligado && configIp(x, s.porta); return c && c.ip === r.prox; });
    if (!prox) return { erro: `Ninguém respondeu pelo endereço ${r.prox} a partir de ${d.nome} (confira o IP, a máscara e a VLAN).`, caminho, saltos, parou: d.id };
    caminho.push(...prox.caminho.slice(1));
    d = aparelho(rede, prox.id);
    saltos.push({ id: d.id, ip: r.prox });
    if (temIp(d, destino)) return { ok: true, caminho, saltos, alvo: d };
    if (d.tipo !== "roteador" && d.tipo !== "internet") return { erro: `${d.nome} não é roteador: não repassa pacotes.`, caminho, saltos, parou: d.id };
  }
  return { erro: "O pacote ficou dando voltas e foi descartado (TTL zerou). Confira as rotas.", caminho, saltos, parou: d.id };
}
function porQueSemSinal(rede, d, porta) {
  if (porta.startsWith("wifi")) return "Confira o nome e a senha da rede sem fio e a distância até o AP.";
  const l = rede.lig.find(x => (x.a[0] === d.id && x.a[1] === porta) || (x.b[0] === d.id && x.b[1] === porta));
  if (!l) return "Não há cabo nela.";
  const e = estadoCabo(rede, l);
  return e.ok ? "Confira os cabos e as portas no resto do caminho." : "Motivo: " + e.motivo + ".";
}
export function resolver(rede, d, nome) {
  if (ipNum(nome) != null) return { ip: nome };
  const servidor = dnsDe(d);
  if (!servidor) return { erro: `${d.nome} não tem servidor DNS configurado.` };
  const ida = entregar(rede, d, servidor);
  if (!ida.ok) return { erro: "Não alcancei o DNS. " + ida.erro };
  const alvo = String(nome).toLowerCase();
  if (ida.alvo.tipo === "internet") return alvo === NUVEM.site ? { ip: NUVEM.publico, caminho: ida.caminho } : { erro: `O DNS não conhece "${nome}".` };
  if (!ida.alvo.cfg.dns?.ativo) return { erro: `${ida.alvo.nome} não está com o serviço DNS ligado.` };
  const r = ida.alvo.cfg.dns.registros.find(x => x.nome.toLowerCase() === alvo);
  return r ? { ip: r.ip, caminho: ida.caminho } : { erro: `O DNS não conhece "${nome}".` };
}
// servico "icmp" é o ping; "tcp" é página, IoT, telnet (o firewall que bloqueia ping deixa passar)
export function ping(rede, d, destino, servico = "icmp") {
  if (!d.ligado) return { erro: `${d.nome} está desligado.` };
  const r = resolver(rede, d, destino);
  if (r.erro) return { erro: r.erro, caminho: [d.id], saltos: [] };
  const ida = entregar(rede, d, r.ip);
  if (!ida.ok) return { ...ida, ip: r.ip };
  const meu = interfacesIp(d)[0]?.ip;
  if (ida.alvo.id !== d.id && servico === "icmp" && ida.alvo.cfg.bloqueiaPing) return { erro: `${ida.alvo.nome} recebeu o pedido, mas o firewall dele bloqueia ping.`, ip: r.ip, caminho: ida.caminho, saltos: ida.saltos };
  if (ida.alvo.id !== d.id) {
    // a volta sai para o endereço pelo qual o pacote deixou a origem
    const s = rota(rede, d, r.ip), origemIp = interfacesIp(d).find(i => i.porta === s.porta)?.ip || meu;
    const volta = entregar(rede, ida.alvo, origemIp);
    if (!volta.ok) return { erro: "O pacote chegou, mas a resposta não voltou. " + volta.erro, ip: r.ip, caminho: ida.caminho, saltos: ida.saltos, parou: volta.parou };
  }
  return { ...ida, ip: r.ip };
}

/* ---------- DHCP ---------- */
export function pedirIp(rede, d, porta) {
  const c = iface(d, porta);
  c.dhcp = true; delete c.lease;
  if (!d.ligado) return { erro: `${d.nome} está desligado.` };
  const usados = new Set();
  for (const x of rede.dev) for (const p of portasDe(x)) { const i = x.tipo !== "internet" && ehDados(p) && iface(x, p); if (i?.lease) usados.add(i.lease.ip); if (i && !i.dhcp && i.ip) usados.add(i.ip); }
  const livre = (ini, fim) => { for (let n = ipNum(ini); n <= ipNum(fim); n++) if (!usados.has(numIp(n))) return numIp(n); return null; };
  for (const s of segmento(rede, d.id, porta)) {
    const x = aparelho(rede, s.id), meu = configIp(x, s.porta);
    if (x.tipo === "servidor" && x.cfg.dhcp?.ativo && meu) {
      const k = x.cfg.dhcp, ip = ipNum(k.inicio) != null && ipNum(k.fim) != null && maskOk(k.mask) && livre(k.inicio, k.fim);
      if (ip) { c.lease = { ip, mask: k.mask, gw: k.gw, dns: k.dns, de: x.nome }; return { ok: true, caminho: s.caminho, lease: c.lease }; }
    }
    if (x.tipo === "roteador" && meu) {
      for (const pool of Object.values(x.cfg.pools || {})) {
        if (!pool.rede || !maskOk(pool.mask) || !mesmaRede(pool.rede, meu.ip, pool.mask)) continue;
        usados.add(meu.ip);
        const base = ipNum(redeDe(pool.rede, pool.mask)), tam = (~ipNum(pool.mask)) >>> 0;
        const ip = livre(numIp(base + 2), numIp(base + tam - 1));
        if (ip) { c.lease = { ip, mask: pool.mask, gw: pool.gw || "", dns: pool.dns || "", de: x.nome }; return { ok: true, caminho: s.caminho, lease: c.lease }; }
      }
    }
  }
  return { erro: "Nenhum servidor DHCP respondeu. O endereço ficou automático (169.254.x.x), que não serve para se comunicar fora." };
}
