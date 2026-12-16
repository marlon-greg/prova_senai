// VÍNCULOS matéria ↔ turma ↔ professor. São cadastrados no SISTEMA DE AULAS (aba Turmas) e só LIDOS aqui:
//   config/aulas.materias[turmaId][uc] = { professor: "email", auxiliares: ["email"] }
// Matéria com professor nesta turma: só ele (e o admin) mexe nas somativas dela. Sem vínculo: como sempre foi.
import { unidadeDaMateria, unidadePorId } from "./plano-curso.js";

let materias = {}, nomes = {};
export function definirVinculos(mapa, equipe = {}) { materias = mapa || {}; nomes = equipe; }

export const nomePessoa = email => nomes[email] || email || "ninguém";
const de = (turmaId, materia) => materias[turmaId]?.[unidadeDaMateria(materia)?.id];
// e-mail do OUTRO professor que é dono desta matéria na turma ("" = posso mexer)
export function outroDono(turmaId, materia, eu) {
  if (!eu || eu.papel === "admin") return "";
  const dono = de(turmaId, materia)?.professor;
  return dono && dono !== String(eu.email).toLowerCase() ? dono : "";
}
export const vinculosDaTurma = turmaId => Object.entries(materias[turmaId] || {}).map(([uc, v]) => ({
  uc, materia: unidadePorId(uc)?.nome || uc.toUpperCase(), professor: v.professor || "", auxiliares: v.auxiliares || [] }));
export const minhasMaterias = (turmaId, email) => vinculosDaTurma(turmaId).filter(v => v.professor === String(email).toLowerCase()).map(v => v.materia);
