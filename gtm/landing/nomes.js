// Nomes de clínica e de dentista escritos por gente: com ou sem título, com &, #, acento, emoji ou 200 letras.
// A landing e o cockpit usam o mesmo arquivo. Aqui nada vira HTML: quem mostra usa textContent.

/** Uma linha só, sem caracteres invisíveis nem inversão de texto, com as letras inteiras até o limite. */
export function limparNome(texto, limite = 240) {
  const t = String(texto ?? '').normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim();
  return [...t].slice(0, limite).join('').trim();
}

const semAcento = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');

const DELA = new Set('dra doutora clinica odontoclinica policlinica'.split(' '));
const DELE = new Set('dr doutor instituto consultorio centro espaco studio estudio atelie grupo nucleo'.split(' '));

/** "da Clínica Sorriso", "do Instituto Vita", "da Dra. Camila"; sem saber, "de Sorriso & Cia", que serve para todos. */
export function comDe(nome) {
  const primeira = semAcento(nome.split(' ')[0] ?? '');
  return `${DELA.has(primeira) ? 'da' : DELE.has(primeira) ? 'do' : 'de'} ${nome}`;
}

const TITULOS = { dra: 'Dra.', doutora: 'Dra.', dr: 'Dr.', doutor: 'Dr.' };
const nomeProprio = (p) => (p === p.toUpperCase() || p === p.toLowerCase() ? p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1).toLocaleLowerCase('pt-BR') : p);
// O que a planilha traz quando ninguém sabe o nome: "não identificado", "N/A", "a confirmar", "recepção", "Dras. ...".
const NAO_SAO_NOMES = new Set('nao sem na nd nada nenhum nenhuma ninguem null undefined a o confirmar verificar descobrir desconhecido desconhecida indefinido indefinida identificar equipe recepcao recepcionista secretaria atendente dentista dentistas clinica consultorio dono dona proprietario proprietaria socio socia socios socias responsavel gestor gestora gerente dras drs doutoras doutores'.split(' '));

/** Como chamar a pessoa: "Dra. Camila Rocha" → "Dra. Camila"; "camila rocha" → "Camila"; sem nome de gente → "". */
export function chamar(pessoa) {
  const semDuvida = limparNome(pessoa).replace(/^(dr|doutor|sr)\(a\)\.?/i, ' '); // "Dr(a)." não diz se é Dra. ou Dr.
  const partes = semDuvida.replace(/\(.*?\)/g, ' ').split(' ').filter((p) => /\p{L}/u.test(p) && !/^sra?\.?$/i.test(p));
  const titulo = TITULOS[semAcento(partes[0] ?? '')];
  if (titulo) partes.shift();
  if (!partes[0] || NAO_SAO_NOMES.has(semAcento(partes[0]))) return '';
  return titulo ? `${titulo} ${nomeProprio(partes[0])}` : nomeProprio(partes[0]);
}
