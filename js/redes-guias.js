// Laboratório de Redes: atividades guiadas (opcionais). Cada passo pode ter uma verificação de redes-verificar.js.
import { novaRede, novoAparelho, conectar, iface, porNome as achar } from "./redes-motor.js";

const M = "255.255.255.0";
const porNome = (r, n) => achar(r, n);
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


export const GUIAS = [
  { id: "primeiro", nome: "Ligar dois computadores", nivel: "Básico", sobre: "Montar a menor rede possível e testar com ping.",
    cenario: () => cenario([["pc", 160, 200], ["pc", 520, 200]]),
    passos: [
      ["Ligue PC1 e PC2 pela porta eth0. Entre aparelhos iguais o cabo é o cruzado; a luz precisa ficar verde.", {"t":"cabo","a":"PC1","b":"PC2"}],
      ["No PC1, aba Configurar: IP 192.168.0.1 e máscara 255.255.255.0.", {"t":"ip","dev":"PC1","ip":"192.168.0.1"}],
      ["No PC2: IP 192.168.0.2 e a mesma máscara.", {"t":"ip","dev":"PC2","ip":"192.168.0.2"}],
      ["Abra a Área de trabalho do PC1, entre no Terminal e digite: ping 192.168.0.2", {"t":"ping","de":"PC1","para":"PC2"}]
    ] },
  { id: "switch", nome: "Rede local com switch", nivel: "Básico", sobre: "Vários aparelhos na mesma rede, cada um numa porta do switch.",
    cenario: () => cenario([["switch", 360, 230], ["pc", 140, 90, ip("192.168.0.1")], ["pc", 360, 70, ip("192.168.0.2")], ["pc", 580, 90, ip("192.168.0.3")], ["impressora", 360, 400]]),
    passos: [
      ["Ligue PC1 ao SW1 com cabo direto.", {"t":"cabo","a":"PC1","b":"SW1"}],
      ["Ligue PC2 e PC3 ao SW1.", {"t":"cabo","a":"PC3","b":"SW1"}],
      ["Ligue a impressora ao SW1 e dê a ela o IP 192.168.0.50.", {"t":"ip","dev":"Imp1","ip":"192.168.0.50"}],
      ["Teste do PC1 para a impressora com ping.", {"t":"ping","de":"PC1","para":"Imp1"}],
      ["Teste do PC1 para o PC3.", {"t":"ping","de":"PC1","para":"PC3"}]
    ] },
  { id: "roteador", nome: "Duas redes e um roteador", nivel: "Intermediário", sobre: "Configurar interfaces e gateway para redes diferentes conversarem.",
    cenario: () => cenario([["roteador", 360, 130], ["switch", 190, 260], ["switch", 530, 260], ["pc", 120, 400, ip("192.168.1.10")], ["pc", 600, 400, ip("192.168.2.10")]],
      [["SW1", "f0/1", "PC1", "eth0", "direto"], ["SW2", "f0/1", "PC2", "eth0", "direto"], ["R1", "g0/0", "SW1", "f0/8", "direto"], ["R1", "g0/1", "SW2", "f0/8", "direto"]]),
    passos: [
      ["No Terminal do R1: enable · configure terminal · interface g0/0 · ip address 192.168.1.1 255.255.255.0 · no shutdown", {"t":"ip","dev":"R1","ip":"192.168.1.1"}],
      ["Faça o mesmo na g0/1 com 192.168.2.1.", {"t":"ip","dev":"R1","ip":"192.168.2.1"}],
      ["No PC1, gateway 192.168.1.1.", {"t":"gateway","dev":"PC1","ip":"192.168.1.1"}],
      ["No PC2, gateway 192.168.2.1.", {"t":"gateway","dev":"PC2","ip":"192.168.2.1"}],
      ["Do PC1, faça ping e tracert para 192.168.2.10.", {"t":"ping","de":"PC1","para":"PC2"}]
    ] },
  { id: "dhcp", nome: "Endereços automáticos (DHCP)", nivel: "Intermediário", sobre: "Um servidor entrega IP, máscara, gateway e DNS.",
    cenario: () => cenario([["switch", 360, 230], ["servidor", 360, 70, ip("192.168.1.2")], ["pc", 130, 380], ["pc", 360, 400], ["pc", 590, 380]],
      [["SW1", "f0/1", "Srv1", "eth0", "direto"], ["SW1", "f0/2", "PC1", "eth0", "direto"], ["SW1", "f0/3", "PC2", "eth0", "direto"], ["SW1", "f0/4", "PC3", "eth0", "direto"]]),
    passos: [
      ["No Srv1, aba Configurar, ligue o serviço DHCP e confira a faixa de endereços."],
      ["No PC1, marque Receber IP automaticamente.", {"t":"dhcp","dev":"PC1"}],
      ["Repita no PC2.", {"t":"dhcp","dev":"PC2"}],
      ["Repita no PC3.", {"t":"dhcp","dev":"PC3"}],
      ["No Terminal do PC1, use ipconfig /all para ver o que chegou e faça ping no PC3.", {"t":"ping","de":"PC1","para":"PC3"}]
    ] },
  { id: "wifi", nome: "Rede sem fio", nivel: "Intermediário", sobre: "Nome, senha, canal e alcance de um ponto de acesso.",
    cenario: () => cenario([["servidor", 140, 120, ip("192.168.1.2")], ["ap", 380, 200], ["notebook", 300, 390], ["celular", 540, 360]], [["AP1", "eth0", "Srv1", "eth0", "direto"]]),
    passos: [
      ["No AP1, defina uma senha. Experimente mudar a banda e o alcance e veja o círculo mudar.", {"t":"wifi_senha","ap":"AP1"}],
      ["No notebook, abra a Área de trabalho > Wi-Fi, escolha a rede e conecte.", {"t":"wifi","dev":"Note1"}],
      ["Conecte o celular da mesma forma.", {"t":"wifi","dev":"Cel1"}],
      ["Dê IPs 192.168.1.x aos dois e faça ping do celular no servidor.", {"t":"ping","de":"Cel1","para":"Srv1"}]
    ] },
  { id: "vlan", nome: "Separar com VLAN", nivel: "Avançado", sobre: "Dois grupos no mesmo switch, sem um enxergar o outro.",
    cenario: () => cenario([["switch", 360, 230], ["pc", 130, 100, ip("192.168.0.1")], ["pc", 130, 370, ip("192.168.0.2")], ["pc", 590, 100, ip("192.168.0.3")], ["pc", 590, 370, ip("192.168.0.4")]],
      [["SW1", "f0/1", "PC1", "eth0", "direto"], ["SW1", "f0/2", "PC2", "eth0", "direto"], ["SW1", "f0/3", "PC3", "eth0", "direto"], ["SW1", "f0/4", "PC4", "eth0", "direto"]]),
    passos: [
      ["No SW1 (Terminal): enable · conf t · int f0/1 · switchport mode access · switchport access vlan 10", {"t":"vlan","sw":"SW1","porta":"f0/1","vlan":10}],
      ["Coloque a f0/2 na VLAN 10.", {"t":"vlan","sw":"SW1","porta":"f0/2","vlan":10}],
      ["Coloque a f0/3 na VLAN 20.", {"t":"vlan","sw":"SW1","porta":"f0/3","vlan":20}],
      ["Coloque a f0/4 na VLAN 20.", {"t":"vlan","sw":"SW1","porta":"f0/4","vlan":20}],
      ["PC1 ainda alcança o PC2.", {"t":"ping","de":"PC1","para":"PC2"}],
      ["PC1 não alcança mais o PC3.", {"t":"ping","de":"PC1","para":"PC3","falha":true}]
    ] },
  { id: "internet", nome: "Acesso à Internet", nivel: "Avançado", sobre: "Rota padrão, DNS e navegação.",
    cenario: () => cenario([["pc", 120, 300, { ...ip("192.168.1.10"), gw: "192.168.1.1" }], ["roteador", 380, 220, { "g0/0": { ip: "192.168.1.1", mask: M, up: true } }], ["internet", 620, 110]],
      [["R1", "g0/0", "PC1", "eth0", "cruzado"]]),
    passos: [
      ["Ligue a g0/1 do R1 à Internet com cabo direto e configure 200.0.0.2 255.255.255.252 (no shutdown).", {"t":"ip","dev":"R1","ip":"200.0.0.2"}],
      ["No R1: ip route 0.0.0.0 0.0.0.0 200.0.0.1", {"t":"rota","dev":"R1","via":"200.0.0.1"}],
      ["No PC1, coloque o DNS 8.8.8.8."],
      ["Na Área de trabalho do PC1, abra o Navegador e acesse internet.com.", {"t":"site","de":"PC1","url":"internet.com"}]
    ] },
  { id: "detetive", nome: "Teste: achar os defeitos", nivel: "Avançado", sobre: "A rede está com quatro erros. Ache e corrija (bom para avaliar).",
    cenario: () => cenario([["roteador", 420, 150, { "g0/0": { ip: "192.168.1.1", mask: M, up: true }, "g0/1": { ip: "10.0.0.1", mask: M, up: false } }], ["switch", 250, 270], ["servidor", 620, 270, ip("10.0.0.10", "10.0.0.1")],
      ["pc", 80, 400, ip("192.168.1.10", "192.168.1.1")], ["pc", 250, 430, ip("192.168.11.20", "192.168.1.1")], ["pc", 420, 400, ip("192.168.1.30", "192.168.1.254")]],
      [["SW1", "f0/1", "PC1", "eth0", "cruzado"], ["SW1", "f0/2", "PC2", "eth0", "direto"], ["SW1", "f0/3", "PC3", "eth0", "direto"], ["R1", "g0/0", "SW1", "f0/8", "direto"], ["R1", "g0/1", "Srv1", "eth0", "cruzado"]]),
    passos: [
      ["PC1 precisa acessar o servidor.", {"t":"ping","de":"PC1","para":"Srv1"}],
      ["PC2 precisa acessar o servidor.", {"t":"ping","de":"PC2","para":"Srv1"}],
      ["PC3 precisa acessar o servidor.", {"t":"ping","de":"PC3","para":"Srv1"}]
    ] },
  { id: "iot", nome: "Casa inteligente (IoT)", nivel: "Intermediário", sobre: "Cadastrar aparelhos num servidor, controlar pelo celular e automatizar.",
    cenario: () => { const r = cenario([["servidor", 130, 110, ip("192.168.1.2")], ["ap", 400, 230], ["celular", 590, 130, { wifi0: { ssid: "SENAI-1", ip: "192.168.1.20", mask: M } }], ["lampada", 260, 370], ["ventilador", 410, 410], ["sensor_temp", 550, 370]], [["AP1", "eth0", "Srv1", "eth0", "direto"]]); const s = porNome(r, "Srv1"); Object.assign(s.cfg.dhcp, { ativo: true, inicio: "192.168.1.100", fim: "192.168.1.150" }); return r; },
    passos: [
      ["No Srv1, ligue o serviço IoT (usuário admin, senha admin)."],
      ["Em Lamp1, Vent1 e Temp1, aba Configurar: conecte no Wi-Fi SENAI-1, marque DHCP e informe o servidor 192.168.1.2.", {"t":"iot","dev":"Temp1"}],
      ["Confira a lâmpada.", {"t":"iot","dev":"Lamp1"}],
      ["Confira o ventilador.", {"t":"iot","dev":"Vent1"}],
      ["No celular, abra Monitor IoT, entre no servidor e ligue a lâmpada.", {"t":"estado","dev":"Lamp1","ligado":true}],
      ["No Monitor IoT, crie a regra: se Temp1 > 28, ligar Vent1.", {"t":"regra","servidor":"Srv1","sensor":"Temp1","alvo":"Vent1"}],
      ["No Temp1, aba Equipamento, suba a temperatura para 30 e veja o ventilador.", {"t":"estado","dev":"Vent1","ligado":true}]
    ] }
];
export const guiaDe = id => GUIAS.find(g => g.id === id);
