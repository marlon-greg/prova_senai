// Laboratório de Redes: a parte de IoT. Os aparelhos se cadastram num servidor, são controlados pela rede
// e o servidor executa regras de automação ("se a temperatura passar de 28, ligue o ventilador").
import { TIPOS, ping, porNome } from "./redes-motor.js";

export function registroDe(rede, d) {
  const c = d.cfg.iot;
  if (!c?.servidor) return { erro: "Informe o endereço do servidor IoT." };
  const r = ping(rede, d, c.servidor, "tcp");
  if (!r.ok) return { erro: r.erro, caminho: r.caminho };
  const s = r.alvo;
  if (s.tipo !== "servidor" || !s.cfg.iot?.ativo) return { erro: `${s.nome} não está com o serviço IoT ligado.` };
  if (c.usuario !== s.cfg.iot.usuario || c.senha !== s.cfg.iot.senha) return { erro: "Usuário ou senha do IoT incorretos." };
  return { ok: true, servidor: s, caminho: r.caminho };
}
export const registradosEm = (rede, srv) => rede.dev.filter(d => TIPOS[d.tipo].iot && registroDe(rede, d).servidor === srv);
// painel aberto de um computador ou celular
export function acessarIoT(rede, cliente, endereco, usuario, senha) {
  const r = ping(rede, cliente, endereco, "tcp");
  if (!r.ok) return { erro: r.erro, caminho: r.caminho };
  const s = r.alvo;
  if (s.tipo !== "servidor" || !s.cfg.iot?.ativo) return { erro: `${s.nome} não está com o serviço IoT ligado.` };
  if (usuario !== s.cfg.iot.usuario || senha !== s.cfg.iot.senha) return { erro: "Usuário ou senha incorretos." };
  return { ok: true, servidor: s, lista: registradosEm(rede, s), caminho: r.caminho };
}
export const condicao = (r, sensor) => r.op === ">" ? sensor.valor > Number(r.valor) : r.op === "<" ? sensor.valor < Number(r.valor) : sensor.valor === Number(r.valor);
export function aplicarRegras(rede) {
  for (const srv of rede.dev.filter(d => d.tipo === "servidor" && d.ligado && d.cfg.iot?.ativo)) {
    const meus = registradosEm(rede, srv), alvos = new Map();
    for (const r of srv.cfg.iot.regras) {
      const s = porNome(rede, r.sensor), a = porNome(rede, r.alvo);
      if (!s || !a || !meus.includes(s) || !meus.includes(a)) continue;
      const vale = condicao(r, s), antes = alvos.get(a);
      // com várias regras no mesmo aparelho, basta uma valer
      if (vale) alvos.set(a, { liga: r.acao === "ligar", vale }); else if (!antes) alvos.set(a, { liga: r.acao !== "ligar", vale });
    }
    for (const [a, x] of alvos) a.on = x.liga;
  }
}
