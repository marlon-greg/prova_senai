import fs from "fs";
// Testa o motor resolvendo todas as missões. Uso: node docs/teste-ui/redes-motor.mjs
const D = process.argv[2] || "../../js";
const M = await import(D + "/redes-motor.js"), T = await import(D + "/redes-terminal.js"), Q = await import(D + "/redes-missoes.js");
const nome = (r, n) => r.dev.find(d => d.nome === n);
const cli = (r, d, cmds) => { const s = {}; for (const c of cmds.split(";")) { const o = T.executar(r, d, s, c.trim()); if (o.linhas.some(l => l.startsWith("%"))) console.log("   aviso CLI:", c, o.linhas[0]); } };
const lig = (r, a, pa, b, pb, c) => { const o = M.conectar(r, [nome(r, a).id, pa], [nome(r, b).id, pb], c); if (o.erro) console.log("  ERRO cabo", o.erro); };
const ip = (r, n, v, gw, dns) => { const d = nome(r, n); Object.assign(M.iface(d, "eth0"), { ip: v, mask: "255.255.255.0" }); if (gw) d.cfg.gw = gw; if (dns) d.cfg.dns = dns; };
const sol = {
  primeiro: r => { lig(r, "PC1", "eth0", "PC2", "eth0", "cruzado"); ip(r, "PC1", "192.168.0.1"); ip(r, "PC2", "192.168.0.2"); },
  switch: r => { ["PC1", "PC2", "PC3", "Imp1"].forEach((n, i) => lig(r, "SW1", "f0/" + (i + 1), n, "eth0", "direto")); ip(r, "Imp1", "192.168.0.50"); },
  roteador: r => { cli(r, nome(r, "R1"), "en;conf t;int g0/0;ip address 192.168.1.1 255.255.255.0;no shut;int g0/1;ip add 192.168.2.1 255.255.255.0;no shutdown;end"); nome(r, "PC1").cfg.gw = "192.168.1.1"; nome(r, "PC2").cfg.gw = "192.168.2.1"; },
  dhcp: r => { nome(r, "Srv1").cfg.dhcp.ativo = true; for (const n of ["PC1", "PC2", "PC3"]) M.pedirIp(r, nome(r, n), "eth0"); },
  wifi: r => { const a = nome(r, "AP1"); a.cfg.senha = "123"; for (const [n, v] of [["Note1", "192.168.1.20"], ["Cel1", "192.168.1.21"]]) Object.assign(M.iface(nome(r, n), "wifi0"), { ssid: a.cfg.ssid, senha: "123", ip: v, mask: "255.255.255.0" }); },
  vlan: r => cli(r, nome(r, "SW1"), "en;conf t;int f0/1;sw mo acc;sw acc vlan 10;int f0/2;switchport access vlan 10;int f0/3;switchport access vlan 20;int fa0/4;switchport access vlan 20;end;show vlan brief;show mac address-table;show run"),
  internet: r => { cli(r, nome(r, "R1"), "en;conf t;int g0/1;ip address 200.0.0.2 255.255.255.252;no shut;exit;ip route 0.0.0.0 0.0.0.0 200.0.0.1;end"); lig(r, "R1", "g0/1", "Internet", "wan", "direto"); nome(r, "PC1").cfg.dns = "8.8.8.8"; },
  detetive: r => { r.lig.find(l => l.cabo === "cruzado" && l.a[1] === "f0/1").cabo = "direto"; ip(r, "PC2", "192.168.1.20", "192.168.1.1"); nome(r, "PC3").cfg.gw = "192.168.1.1"; cli(r, nome(r, "R1"), "en;conf t;int g0/1;no shut;end"); }
};
let falhas = 0;
for (const m of Q.MISSOES) {
  const r = m.montar(), antes = Q.conferir(r, m.id).filter(o => o.feito).length;
  sol[m.id](r);
  const res = Q.conferir(r, m.id), ok = res.every(o => o.feito);
  console.log(m.id, "antes", antes + "/" + res.length, "| resolvida:", ok, ok ? "" : res.filter(o => !o.feito).map(o => o.texto));
  if (!ok || antes === res.length) falhas++;
}
const r = Q.missaoDe("detetive").montar();
for (const n of ["PC1", "PC2", "PC3"]) console.log(n, "→", M.ping(r, nome(r, n), "10.0.0.10").erro);
const i = Q.missaoDe("internet").montar(); sol.internet(i); console.log(T.executar(i, nome(i, "PC1"), {}, "tracert internet.com").linhas.join("\n"));
const c = M.novaRede(), pc = M.novoAparelho(c, "pc"), sw = M.novoAparelho(c, "switch");
M.conectar(c, [pc.id, "serial"], [sw.id, "console"], "console");
const ses = {}; for (const x of ["console", "en", "conf t", "hostname Sala1", "end", "quit"]) T.executar(c, pc, ses, x);
if (sw.nome !== "Sala1" || ses.remoto) { falhas++; console.log("console falhou"); }
console.log("falhas:", falhas);
process.exitCode = falhas ? 1 : 0;
