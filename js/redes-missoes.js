// Laboratório de Redes: missões. Cada uma monta um cenário e confere objetivos olhando a rede (nada é "marcado à mão").
import { novaRede, novoAparelho, conectar, iface, ping, aparelho, segmento, estadoCabo, pedirIp, dnsDe, NUVEM } from "./redes-motor.js";

const M = "255.255.255.0";
const lista = (r, ...tipos) => r.dev.filter(d => tipos.includes(d.tipo));
const porNome = (r, n) => r.dev.find(d => d.nome === n);
const pinga = (r, a, b) => !!(a && b && ping(r, a, typeof b === "string" ? b : meuIp(b)).ok);
const meuIp = d => { const c = d && iface(d, d.tipo === "celular" ? "wifi0" : "eth0"); return c?.lease?.ip || c?.ip || (d?.tipo === "notebook" ? iface(d, "wifi0").lease?.ip || iface(d, "wifi0").ip : "") || "0.0.0.0"; };
function cenario(pecas, cabos = []) {
  const r = novaRede();
  for (const [tipo, x, y, ips] of pecas) {
    const d = novoAparelho(r, tipo, x, y);
    for (const [p, v] of Object.entries(ips || {})) if (p === "gw" || p === "dns" || p === "ssid" || p === "senha") d.cfg[p] = v; else Object.assign(iface(d, p), v);
  }
  for (const [a, pa, b, pb, cabo] of cabos) conectar(r, [porNome(r, a).id, pa], [porNome(r, b).id, pb], cabo);
  return r;
}
const ip = (n, gw) => ({ eth0: { ip: n, mask: M }, ...(gw ? { gw } : {}) });

export const MISSOES = [
  { id: "primeiro", nome: "Primeiro contato", icone: "🤝", nivel: 1,
    historia: "Ana e Bruno querem jogar em dupla. Ligue os dois computadores, direto um no outro.",
    objetivos: [["Ligue PC1 e PC2 com o cabo certo (luz verde)", r => r.lig.some(l => l.cabo !== "console" && estadoCabo(r, l).ok)],
      ["Dê um IP da mesma rede a cada um (aba Configurar)", r => !!(iface(porNome(r, "PC1") || r.dev[0], "eth0").ip && iface(porNome(r, "PC2") || r.dev[1], "eth0").ip)],
      ["Faça o PC1 pingar o PC2 (aba Terminal)", r => pinga(r, porNome(r, "PC1"), porNome(r, "PC2"))]],
    dica: "Computador com computador é aparelho igual: o cabo é o cruzado. Ex.: 192.168.0.1 e 192.168.0.2, máscara 255.255.255.0.",
    montar: () => cenario([["pc", 160, 200], ["pc", 520, 200]]) },
  { id: "switch", nome: "A turma toda", icone: "🔀", nivel: 1,
    historia: "Agora são três computadores e uma impressora. Um cabo entre cada par não dá: use o switch.",
    objetivos: [["Ligue os três PCs e a impressora no switch", r => { const s = lista(r, "switch")[0]; return !!s && r.lig.filter(l => (l.a[0] === s.id || l.b[0] === s.id) && estadoCabo(r, l).ok).length >= 4; }],
      ["PC1 alcança PC2 e PC3", r => pinga(r, porNome(r, "PC1"), porNome(r, "PC2")) && pinga(r, porNome(r, "PC1"), porNome(r, "PC3"))],
      ["PC1 alcança a impressora", r => pinga(r, porNome(r, "PC1"), lista(r, "impressora")[0])]],
    dica: "Aparelhos diferentes (PC ↔ switch) usam cabo direto. A impressora também precisa de IP: 192.168.0.50.",
    montar: () => cenario([["switch", 360, 230], ["pc", 140, 90, ip("192.168.0.1")], ["pc", 360, 70, ip("192.168.0.2")], ["pc", 580, 90, ip("192.168.0.3")], ["impressora", 360, 400]]) },
  { id: "roteador", nome: "Ponte entre redes", icone: "🌉", nivel: 2,
    historia: "O laboratório (192.168.1.0) precisa conversar com a secretaria (192.168.2.0). Quem une redes é o roteador.",
    objetivos: [["Configure as duas interfaces do R1 e ative com \"no shutdown\"", r => { const x = lista(r, "roteador")[0]; return !!x && ["g0/0", "g0/1"].every(p => iface(x, p).up && iface(x, p).ip); }],
      ["Coloque o gateway nos computadores", r => lista(r, "pc").every(d => d.cfg.gw)],
      ["PC1 (laboratório) pinga PC2 (secretaria)", r => pinga(r, porNome(r, "PC1"), porNome(r, "PC2"))]],
    dica: "No terminal do R1: enable · conf t · int g0/0 · ip address 192.168.1.1 255.255.255.0 · no shut. Repita na g0/1 com 192.168.2.1.",
    montar: () => cenario([["roteador", 360, 130], ["switch", 190, 260], ["switch", 530, 260], ["pc", 120, 400, ip("192.168.1.10")], ["pc", 600, 400, ip("192.168.2.10")]],
      [["SW1", "f0/1", "PC1", "eth0", "direto"], ["SW2", "f0/1", "PC2", "eth0", "direto"], ["R1", "g0/0", "SW1", "f0/8", "direto"], ["R1", "g0/1", "SW2", "f0/8", "direto"]]) },
  { id: "dhcp", nome: "IP sem digitar", icone: "🎁", nivel: 2,
    historia: "Chegaram computadores novos e ninguém quer digitar endereço um por um. Ligue o DHCP no servidor.",
    objetivos: [["Ative o serviço DHCP no Srv1", r => lista(r, "servidor").some(s => s.cfg.dhcp.ativo)],
      ["Os três PCs recebem IP automaticamente", r => lista(r, "pc").length >= 3 && lista(r, "pc").every(d => !!iface(d, "eth0").lease)],
      ["PC1 pinga o PC3", r => pinga(r, porNome(r, "PC1"), porNome(r, "PC3"))]],
    dica: "No Srv1, aba Configurar: ligue o DHCP. Depois, em cada PC, marque \"Receber IP automaticamente\" (ou use ipconfig /renew).",
    montar: () => cenario([["switch", 360, 230], ["servidor", 360, 70, ip("192.168.1.2")], ["pc", 130, 380], ["pc", 360, 400], ["pc", 590, 380]],
      [["SW1", "f0/1", "Srv1", "eth0", "direto"], ["SW1", "f0/2", "PC1", "eth0", "direto"], ["SW1", "f0/3", "PC2", "eth0", "direto"], ["SW1", "f0/4", "PC3", "eth0", "direto"]]) },
  { id: "wifi", nome: "Sem fios", icone: "📶", nivel: 2,
    historia: "A biblioteca quer Wi-Fi com senha para o notebook e o celular.",
    objetivos: [["Coloque uma senha no AP1", r => lista(r, "ap").some(a => a.cfg.senha)],
      ["Conecte o notebook e o celular à rede", r => ["notebook", "celular"].every(t => lista(r, t).some(d => segmento(r, d.id, "wifi0").length))],
      ["O celular pinga o servidor", r => pinga(r, lista(r, "celular")[0], porNome(r, "Srv1"))]],
    dica: "No AP: nome (SSID) e senha. No notebook e no celular, aba Configurar, interface wifi0: o mesmo nome e senha, e um IP 192.168.1.x.",
    montar: () => cenario([["servidor", 140, 120, ip("192.168.1.2")], ["ap", 380, 200], ["notebook", 300, 390], ["celular", 540, 360]], [["AP1", "eth0", "Srv1", "eth0", "direto"]]) },
  { id: "vlan", nome: "Salas separadas", icone: "🧱", nivel: 3,
    historia: "Alunos e professores usam o mesmo switch, mas um grupo não pode enxergar o outro. Crie duas VLANs.",
    objetivos: [["PC1 e PC2 na VLAN 10", r => { const s = lista(r, "switch")[0]; return !!s && iface(s, "f0/1").vlan === 10 && iface(s, "f0/2").vlan === 10; }],
      ["PC3 e PC4 na VLAN 20", r => { const s = lista(r, "switch")[0]; return !!s && iface(s, "f0/3").vlan === 20 && iface(s, "f0/4").vlan === 20; }],
      ["PC1 fala com PC2, mas NÃO com PC3", r => { const s = lista(r, "switch")[0]; return !!s && iface(s, "f0/1").vlan !== iface(s, "f0/3").vlan && pinga(r, porNome(r, "PC1"), porNome(r, "PC2")) && !pinga(r, porNome(r, "PC1"), porNome(r, "PC3")); }]],
    dica: "No switch: en · conf t · int f0/1 · switchport mode access · switchport access vlan 10. Repita nas outras portas.",
    montar: () => cenario([["switch", 360, 230], ["pc", 130, 100, ip("192.168.0.1")], ["pc", 130, 370, ip("192.168.0.2")], ["pc", 590, 100, ip("192.168.0.3")], ["pc", 590, 370, ip("192.168.0.4")]],
      [["SW1", "f0/1", "PC1", "eth0", "direto"], ["SW1", "f0/2", "PC2", "eth0", "direto"], ["SW1", "f0/3", "PC3", "eth0", "direto"], ["SW1", "f0/4", "PC4", "eth0", "direto"]]) },
  { id: "internet", nome: "Rumo à Internet", icone: "🌎", nivel: 3,
    historia: "O provedor entregou o link: seu lado é 200.0.0.2 (máscara 255.255.255.252) e o deles é 200.0.0.1.",
    objetivos: [["Ligue a g0/1 do R1 à Internet e configure 200.0.0.2", r => lista(r, "roteador").some(x => iface(x, "g0/1").ip === "200.0.0.2" && iface(x, "g0/1").up)],
      ["Crie a rota padrão no R1", r => lista(r, "roteador").some(x => x.cfg.rotas.some(k => k.mask === "0.0.0.0" && k.via === NUVEM.ip))],
      ["PC1 abre o site internet.com", r => { const d = porNome(r, "PC1"); return !!d && dnsDe(d) === NUVEM.publico && pinga(r, d, NUVEM.site); }]],
    dica: "ip route 0.0.0.0 0.0.0.0 200.0.0.1 no R1. No PC1, gateway 192.168.1.1 e DNS 8.8.8.8. Cabo entre roteador e Internet: direto.",
    montar: () => cenario([["pc", 120, 300, { ...ip("192.168.1.10"), gw: "192.168.1.1" }], ["roteador", 380, 220, { "g0/0": { ip: "192.168.1.1", mask: M, up: true } }], ["internet", 620, 110]],
      [["R1", "g0/0", "PC1", "eth0", "cruzado"]]) },
  { id: "detetive", nome: "Detetive da rede", icone: "🕵️", nivel: 3,
    historia: "Alguém mexeu em tudo e ninguém acessa o servidor! São quatro problemas. Use ping, ipconfig e show para achar.",
    objetivos: [["PC1 acessa o Srv1", r => pinga(r, porNome(r, "PC1"), porNome(r, "Srv1"))],
      ["PC2 acessa o Srv1", r => pinga(r, porNome(r, "PC2"), porNome(r, "Srv1"))],
      ["PC3 acessa o Srv1", r => pinga(r, porNome(r, "PC3"), porNome(r, "Srv1"))]],
    dica: "Olhe as luzes dos cabos, o IP e a máscara de cada PC, o gateway e se as portas do roteador estão ativas.",
    montar: () => cenario([["roteador", 420, 150, { "g0/0": { ip: "192.168.1.1", mask: M, up: true }, "g0/1": { ip: "10.0.0.1", mask: M, up: false } }], ["switch", 250, 270], ["servidor", 620, 270, ip("10.0.0.10", "10.0.0.1")],
      ["pc", 80, 400, ip("192.168.1.10", "192.168.1.1")], ["pc", 250, 430, ip("192.168.11.20", "192.168.1.1")], ["pc", 420, 400, ip("192.168.1.30", "192.168.1.254")]],
      [["SW1", "f0/1", "PC1", "eth0", "cruzado"], ["SW1", "f0/2", "PC2", "eth0", "direto"], ["SW1", "f0/3", "PC3", "eth0", "direto"], ["R1", "g0/0", "SW1", "f0/8", "direto"], ["R1", "g0/1", "Srv1", "eth0", "cruzado"]]) }
];
export const missaoDe = id => MISSOES.find(m => m.id === id);
export function conferir(rede, id) {
  const m = missaoDe(id);
  if (!m) return [];
  return m.objetivos.map(([texto, ok]) => { let feito = false; try { feito = !!ok(rede); } catch { /* aparelho apagado */ } return { texto, feito }; });
}
