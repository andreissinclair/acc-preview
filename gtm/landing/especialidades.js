// As especialidades que o link da clínica pode trazer (?esp=). O nome é o que o cockpit e a ficha do fechamento mostram.
// Na página, cenas.js diz quais regras cada uma liga.

export const ESPECIALIDADES = {
  hof: { nome: 'Odontologia e harmonização facial' },
  implantes: { nome: 'Implantes e estética dental' },
  odonto: { nome: 'Odontologia geral' },
  pediatria: { nome: 'Odontopediatria' },
};

export const especialidadeValida = (esp) => Object.keys(ESPECIALIDADES).find((x) => x === String(esp ?? '').toLowerCase().trim()) ?? '';
