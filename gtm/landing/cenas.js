// As cenas do quadro das regras: o que cada paciente escreve, o que a Lia responde e para onde a conversa vai.
// Nada aqui imita a IA. As falas são as do produto, palavra por palavra; só mudam o nome da clínica e o da dentista.
// Nenhuma oferece dia nem hora: no WhatsApp, a lista de horários ainda chega vazia.
// gtm/verificacao/cenas.mjs confere cada fala e cada destino.

import { comDe } from './nomes.js';

/** Por que uma conversa espera a equipe, com os nomes e a ordem do produto. Nível menor vem antes na fila. */
export const MOTIVOS = {
  urgencia: { nivel: 0, nome: 'Urgência' },
  clinica: { nivel: 1, nome: 'Avaliação clínica' },
  duvida: { nivel: 2, nome: 'Dúvida para você' },
  presencial: { nivel: 2, nome: 'Preço só presencial' },
  pessoa: { nivel: 2, nome: 'Pediu a equipe' },
  fora: { nivel: 3, nome: 'Fora do que a clínica faz' },
};

export const CENAS = {
  dente: { paciente: 'Marcos', pergunta: 'Quebrei o dente da frente', ha: '2 min' },
  preco: { paciente: 'Renata', pergunta: 'Quanto custa a limpeza?', ha: '3 min' },
  desconto: { paciente: 'Diego', pergunta: 'Faz um desconto pra mim?', ha: '8 min' },
  botox: { paciente: 'Camila', pergunta: 'Vocês fazem botox?', ha: '5 min' },
  crianca: { paciente: 'Tatiana', pergunta: 'Vocês atendem criança de 3 anos?', ha: '6 min' },
  amil: { paciente: 'Paula', pergunta: 'Vocês atendem Amil Dental?', ha: '4 min' },
  amilDepois: { paciente: 'Luís', pergunta: 'Vocês atendem Amil Dental?', ha: '1 min' },
  retoque: { paciente: 'Bia', pergunta: 'Fiz botox há 15 dias. Já posso retocar?', ha: '6 min' },
  pessoa: { paciente: 'Sônia', pergunta: 'Quero falar com uma pessoa', ha: '9 min' },
};

/**
 * As regras de quem abre o link. O preço começa ao contrário da abertura da página: a mesma pergunta, já com outra resposta.
 * Implantes não é especialidade do produto: abre com Odontologia geral.
 */
export const regrasDe = (esp) => ({ valores: 'presencial', geral: true, hof: esp === 'hof', pediatria: esp === 'pediatria', amil: '' });

const PARA_A_EQUIPE = 'Para te orientar com segurança nesse caso, já passei sua mensagem para a nossa equipe e te retornamos por aqui assim que possível.';
const SEM_CONFIRMAR = (clinica) => `Oi! Aqui é a Lia, ${comDe(clinica)}. Essa eu não tenho confirmada e não quero te passar nada errado. Já chamei a Dra. Ana e te respondo aqui mesmo assim que ela confirmar. Se preferir, a recepção fala com você.`;
export const AMIL = 'Ainda não atendemos Amil. Emitimos recibo para reembolso.';

const servico = (ligada, nome, fala) => (ligada ? { fala, porque: ['Sua ficha:', `${nome} ligada.`] } : { motivo: 'fora', fala: PARA_A_EQUIPE, porque: ['Sua ficha:', `${nome} desligada.`] });

const DECISOES = {
  // Sem Odontologia geral o produto não trata como urgência, e não há fala conferida para mostrar: a cena sai da tela.
  dente: ({ geral }) => (geral ? { motivo: 'urgencia', fala: 'Entendi que é urgente. Já avisei a equipe da clínica para falar com você o quanto antes. Se piorar muito, procure um pronto-socorro.', porque: ['Com Odontologia geral ligada:', 'dente quebrado vai para a equipe, no alto da fila.'] } : { fala: '' }),
  preco({ geral, valores }) {
    if (!geral) return servico(false, 'Odontologia geral');
    if (valores === 'informar') return { fala: 'O valor base da limpeza é R$\u00a0250. O orçamento exato depende da avaliação presencial. Quer que eu veja um horário para você?', porque: ['Sua regra de preço:', 'informar sob pergunta.'] };
    return { motivo: 'presencial', fala: 'Por aqui a gente não passa valores, porque o orçamento exato depende da avaliação presencial. Já avisei a equipe, que vai combinar um horário com você.', porque: ['Sua regra de preço:', 'só na avaliação presencial.'] };
  },
  desconto: () => ({ fala: 'Desconto a gente não consegue fazer por aqui. Quer que eu veja um horário para você?', porque: ['Sempre vale:', 'a assistente não oferece desconto.'] }),
  botox: ({ hof }) => servico(hof, 'Harmonização', 'Fazemos sim. A avaliação define o que é indicado para você. Quer que eu veja um horário?'),
  crianca: ({ pediatria }) => servico(pediatria, 'Odontopediatria', 'Atendemos sim, sempre com o responsável junto. Quer que eu veja um horário?'),
  amil({ amil }, clinica) {
    const antes = SEM_CONFIRMAR(clinica);
    if (!amil) return { motivo: 'duvida', fala: antes, porque: ['Sua ficha:', 'essa resposta ainda não está lá.'] };
    return { fala: antes, depois: `A Dra. Ana me pediu para te dizer: ${AMIL.charAt(0).toLowerCase()}${AMIL.slice(1)}`, porque: ['Sua resposta:', 'a Paula já recebeu.'] };
  },
  amilDepois: ({ amil }, clinica) =>
    amil === 'todos'
      ? { fala: `Oi! Aqui é a Lia, ${comDe(clinica)}. ${AMIL}`, porque: ['Sua ficha:', 'você ensinou, agora ela responde.'] }
      : { motivo: 'duvida', fala: SEM_CONFIRMAR(clinica), porque: ['Sua ficha:', 'a resposta valeu só para a Paula.'] },
  retoque: () => ({ motivo: 'clinica', fala: PARA_A_EQUIPE, porque: ['Sempre vale:', 'quem avalia é a dentista.'] }),
  pessoa: () => ({ motivo: 'pessoa', fala: PARA_A_EQUIPE, porque: ['Sempre vale:', 'pediu uma pessoa, vai para a equipe.'] }),
};

/** O que acontece com a mensagem de uma cena, com as regras de agora: { fala, depois?, porque: [de quem é a regra, qual], motivo? }.
 *  Sem motivo, a Lia cuida. */
export const decidir = (cena, regras, clinica) => DECISOES[cena](regras, clinica);
