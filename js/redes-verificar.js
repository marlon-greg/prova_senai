// Laboratório de Redes: verificações objetivas sobre uma rede montada. São dados (JSON), por isso servem para as
// atividades guiadas, para o botão "Testar" e para corrigir questão de prova (no navegador e no servidor).
import { TIPOS, porNome, aparelho, iface, interfacesIp, portasDe, segmento, estadoCabo, ping, apDoCliente, gatewayDe } from "./redes-motor.js";
import { registroDe } from "./redes-iot.js";

const ipDe = d => interfacesIp(d).find(i => !i.apipa)?.ip;
const destino = (rede, para) => { const d = porNome(rede, para); return d ? ipDe(d) || "0.0.0.0" : para; };
const wifi = d => portasDe(d).find(p => p.startsWith("wifi") && apDoCliente(d.__rede, d, p));

export const VERIFICACOES = {
  ping: { texto: v => v.falha ? `${v.de} NÃO deve alcançar ${v.para}` : `${v.de} deve alcançar ${v.para} (ping)`,
    ok: (r, v) => { const d = porNome(r, v.de); if (!d) return false; const alvo = porNome(r, v.para); if (v.falha && alvo && !ipDe(alvo)) return false; return !!ping(r, d, destino(r, v.para)).ok !== !!v.falha; } },
  site: { texto: v => `${v.de} deve abrir ${v.url} no navegador`, ok: (r, v) => { const d = porNome(r, v.de), x = d && ping(r, d, v.url, "tcp"); return !!x?.ok && (x.alvo.tipo === "internet" || !!x.alvo.cfg.web?.ativo); } },
  ip: { texto: v => `${v.dev} com o endereço ${v.ip}`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && interfacesIp(d).some(i => i.ip === v.ip); } },
  gateway: { texto: v => `${v.dev} com gateway ${v.ip}`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && gatewayDe(d) === v.ip; } },
  dhcp: { texto: v => `${v.dev} recebe o IP automaticamente`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && portasDe(d).some(p => p !== "serial" && iface(d, p).dhcp && iface(d, p).lease); } },
  cabo: { texto: v => `${v.a} ligado a ${v.b} com sinal`, ok: (r, v) => { const [a, b] = [porNome(r, v.a), porNome(r, v.b)]; return !!a && !!b && r.lig.some(l => l.cabo !== "console" && [l.a[0], l.b[0]].sort().join() === [a.id, b.id].sort().join() && estadoCabo(r, l).ok); } },
  wifi: { texto: v => `${v.dev} conectado ao Wi-Fi`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && portasDe(d).some(p => p.startsWith("wifi") && apDoCliente(r, d, p)); } },
  wifi_senha: { texto: v => `A rede sem fio de ${v.ap} protegida por senha`, ok: (r, v) => String(porNome(r, v.ap)?.cfg.senha || "").length >= 1 },
  vlan: { texto: v => `Porta ${v.porta} de ${v.sw} na VLAN ${v.vlan}`, ok: (r, v) => { const s = porNome(r, v.sw); return !!s && iface(s, v.porta).modo !== "trunk" && iface(s, v.porta).vlan === Number(v.vlan); } },
  rota: { texto: v => `${v.dev} com rota padrão para ${v.via}`, ok: (r, v) => !!porNome(r, v.dev)?.cfg.rotas?.some(x => x.mask === "0.0.0.0" && x.via === v.via) },
  iot: { texto: v => `${v.dev} cadastrado no servidor IoT`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && !!registroDe(r, d).ok; } },
  regra: { texto: v => `Automação em ${v.servidor}: ${v.sensor} controla ${v.alvo}`, ok: (r, v) => !!porNome(r, v.servidor)?.cfg.iot?.regras.some(x => x.sensor === v.sensor && x.alvo === v.alvo) },
  estado: { texto: v => `${v.dev} ${v.ligado ? "ligado" : "desligado"}`, ok: (r, v) => { const d = porNome(r, v.dev); return !!d && !!d.on === !!v.ligado; } },
  telnet: { texto: v => `${v.de} consegue acessar ${v.para} por Telnet`, ok: (r, v) => { const d = porNome(r, v.de), x = d && ping(r, d, destino(r, v.para), "tcp"); return !!x?.ok && !!x.alvo.cfg.vty; } },
  aparelhos: { texto: v => `Pelo menos ${v.qtd} de: ${TIPOS[v.tipo]?.nome || v.tipo}`, ok: (r, v) => r.dev.filter(d => d.tipo === v.tipo).length >= Number(v.qtd) }
};
export const textoVerificacao = v => v.texto || VERIFICACOES[v.t]?.texto(v) || "?";
export function verificar(rede, v) { try { return !!VERIFICACOES[v.t]?.ok(rede, v); } catch { return false; } }
export function avaliar(rede, lista = []) {
  const itens = lista.map(v => ({ texto: textoVerificacao(v), ok: verificar(rede, v), peso: Number(v.peso) > 0 ? Number(v.peso) : 1 }));
  const total = itens.reduce((s, i) => s + i.peso, 0);
  return { itens, nota: total ? itens.reduce((s, i) => s + (i.ok ? i.peso : 0), 0) / total : 0 };
}
// verificações que a rede atual já cumpre (o professor monta a solução e escolhe quais cobrar)
export function sugerir(rede) {
  const s = [], hosts = rede.dev.filter(d => TIPOS[d.tipo].host && !TIPOS[d.tipo].iot);
  for (const d of rede.dev) {
    for (const i of TIPOS[d.tipo].host || d.tipo === "roteador" ? interfacesIp(d).filter(i => !i.apipa) : []) s.push(iface(d, i.porta).dhcp ? { t: "dhcp", dev: d.nome } : { t: "ip", dev: d.nome, ip: i.ip });
    if (d.cfg.gw) s.push({ t: "gateway", dev: d.nome, ip: d.cfg.gw });
    if (d.tipo === "switch") for (const p of portasDe(d)) { const c = p !== "console" && iface(d, p); if (c && c.vlan > 1) s.push({ t: "vlan", sw: d.nome, porta: p, vlan: c.vlan }); }
    if (d.tipo === "ap" && d.cfg.senha) s.push({ t: "wifi_senha", ap: d.nome });
    if (portasDe(d).some(p => p.startsWith("wifi") && apDoCliente(rede, d, p))) s.push({ t: "wifi", dev: d.nome });
    for (const r of d.cfg.rotas || []) if (r.mask === "0.0.0.0") s.push({ t: "rota", dev: d.nome, via: r.via });
    if (TIPOS[d.tipo].iot && registroDe(rede, d).ok) s.push({ t: "iot", dev: d.nome });
    for (const r of d.cfg.iot?.regras || []) s.push({ t: "regra", servidor: d.nome, sensor: r.sensor, alvo: r.alvo });
  }
  for (const l of rede.lig) if (l.cabo !== "console" && estadoCabo(rede, l).ok) s.push({ t: "cabo", a: aparelho(rede, l.a[0]).nome, b: aparelho(rede, l.b[0]).nome });
  for (const a of hosts) for (const b of hosts) if (a !== b && ipDe(b)) s.push({ t: "ping", de: a.nome, para: b.nome, ...(ping(rede, a, ipDe(b)).ok ? {} : { falha: true }) });
  return s.slice(0, 80);
}
// descrição da rede em texto (boletim, PDF e painel do professor)
export function textoRede(rede) {
  const L = rede.dev.map(d => `${d.nome} (${TIPOS[d.tipo].nome})${d.ligado ? "" : " desligado"}${interfacesIp(d).map(i => ` · ${i.porta}: ${i.ip}/${i.mask}`).join("")}${d.cfg.gw ? " · gateway " + d.cfg.gw : ""}`);
  for (const l of rede.lig) L.push(`${aparelho(rede, l.a[0]).nome} ${l.a[1]} ↔ ${aparelho(rede, l.b[0]).nome} ${l.b[1]} (cabo ${l.cabo}${estadoCabo(rede, l).ok ? "" : ", sem sinal"})`);
  return L.join("\n");
}
