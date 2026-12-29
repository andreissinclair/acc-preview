// A página da landing: lê para quem é (?clinica= e ?esp=), toca a simulação das regras e mostra a oferta da cópia pública.
// Nada sai deste aparelho: sem pedidos à rede, sem guardar nada. Todo texto de fora entra por textContent.

import { AMIL, CENAS, decidir, MOTIVOS, regrasDe } from './cenas.js';
import { ATRASO, CONTAGEM, DEVOLUCAO, EXCEDENTE, RETRATO, SEU_NUMERO } from './contrato.js';
import { especialidadeValida } from './especialidades.js';
import { limparNome } from './nomes.js';

const $ = (seletor, onde = document) => onde.querySelector(seletor);
const $$ = (seletor, onde = document) => [...onde.querySelectorAll(seletor)];

function el(tag, atributos, ...filhos) {
  const e = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos ?? {})) {
    if (typeof valor === 'function') e.addEventListener(nome, valor);
    else if (valor !== false && valor !== undefined) e.setAttribute(nome, valor);
  }
  e.append(...filhos.flat().filter(Boolean));
  return e;
}

function icone(nome) {
  const [svg, use] = ['svg', 'use'].map((t) => document.createElementNS('http://www.w3.org/2000/svg', t));
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${nome}`);
  svg.append(use);
  return svg;
}

// O movimento só mostra causa e efeito: a resposta troca, e a paciente vai para o outro grupo da fila.
const parado = matchMedia('(prefers-reduced-motion: reduce)');
/** Anima de onde a peça estava até onde já está. Com movimento reduzido não faz nada: o resultado já está na tela. */
const mover = (e, quadros, duration, delay = 0) => (parado.matches ? null : e.animate(quadros, { duration, delay, fill: 'both', easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }));
const SURGIR = [{ opacity: 0 }, { opacity: 1 }];

let ultimo = null;
/** O segundo toque de um toque duplo cai em quem subiu para o lugar. No mesmo ponto da tela, por meio segundo, ele não vale; o teclado vale. */
const umToque = (fazer) => (e) => {
  if (ultimo && e.detail && e.timeStamp - ultimo.timeStamp < 500 && Math.hypot(e.clientX - ultimo.clientX, e.clientY - ultimo.clientY) < 24) return;
  ultimo = e;
  fazer(e);
};

const suave = () => (parado.matches ? 'auto' : 'smooth');
const umaColuna = matchMedia('(max-width: 699px)');

const linhas = (pares) => pares.filter(([, texto]) => texto).map(([nome, ...textos]) => el('div', null, el('dt', null, nome), textos.filter(Boolean).map((t) => el('dd', null, t.trim()))));

// ------------------------------------------------------------------------------------------------------ quem visita

const parametros = new URLSearchParams(location.search);
const clinica = limparNome(parametros.get('clinica'));
const esp = especialidadeValida(parametros.get('esp'));

if (clinica) {
  $('.clinica').textContent = `Para ${clinica}`;
  $('.clinica').hidden = false;
}

// -------------------------------------------------------------------------------------------- a simulação das regras

const ficha = $('.ficha');
const tela = { abas: $$('.abas button', ficha), controles: $$('.controle > [data-aba]', ficha), ensinar: $('.ensinar', ficha), conv: $('.conv', ficha), fila: $('.fila', ficha) };
const especialidades = $$('[type=checkbox]', ficha);

const regras = regrasDe(esp);
/** A conversa que cada aba abre: a que muda quando a regra muda. */
const prova = { valores: 'preco', especialidades: esp === 'pediatria' ? 'crianca' : 'botox', ensinar: 'amil' };
let aba = 'valores';
let aberta = 'preco';
/** Quem acabou de escrever, por causa da última regra. Abrir a conversa de outra pessoa não muda a hora nem a ordem da fila. */
let recente = 'preco';
/** Quem já escreveu para a clínica de exemplo: as três pessoas da abertura da página, e as que cada teste traz. */
const chegaram = new Set(['dente', 'preco', 'desconto']);
/** Até o primeiro toque, o Painel conta a abertura como ela está na tela, com o preço informado. Depois, a ficha manda. */
const daAbertura = { ...regras, valores: 'informar' };
let mexeu = false;

/** O preço só vai para a mensagem pronta quando foi ela que escolheu. */
let mudouPreco = false;

const decisao = (cena, quais = regras) => decidir(cena, quais, clinica || 'Clínica Sorriso');

function abrir(cena) {
  aberta = cena;
  mexeu = true;
  desenhar();
}

/** No celular a fila fica embaixo da conversa: quem toca numa paciente é levada até o começo da conversa dela, se ele não estiver à vista. */
function abrirDaFila(cena) {
  abrir(cena);
  $('.conv-topo', tela.conv).scrollIntoView({ block: 'nearest', behavior: suave() });
}

function chegar(cena) {
  recente = cena;
  chegaram.add(cena);
  abrir(cena);
}

function trocarAba(nova) {
  aba = nova;
  chegar(nova === 'ensinar' && regras.amil ? 'amilDepois' : prova[nova]);
  // No celular a resposta nasce embaixo da regra e pode ficar fora da tela: a página anda só o que falta, sem esconder a
  // aba tocada. O .fio já guarda a altura da resposta mais comum, para ela não andar de novo a cada regra.
  const falta = $('.fio', tela.conv).getBoundingClientRect().bottom - innerHeight;
  const folga = ficha.getBoundingClientRect().top - 8;
  const cortaOBalao = falta > 34; // menos que isso é só o nome de quem respondeu
  if (umaColuna.matches && cortaOBalao && folga > 0) scrollBy({ top: Math.min(falta, folga), behavior: suave() });
}

function ensinar(como) {
  regras.amil = como;
  chegaram.delete('amilDepois');
  chegar(como ? 'amilDepois' : 'amil');
  $('button', tela.ensinar).focus({ preventScroll: true });
}

function desenharControle() {
  for (const b of tela.abas) {
    b.setAttribute('aria-selected', b.dataset.aba === aba);
    b.tabIndex = b.dataset.aba === aba ? 0 : -1;
  }
  $('#ficha').setAttribute('aria-labelledby', `aba-${aba}`);
  for (const c of tela.controles) c.hidden = c.dataset.aba !== aba;
  for (const r of $$('[type=radio]', ficha)) r.checked = r.value === regras.valores;
  for (const c of especialidades) c.checked = regras[c.name];
  const unica = especialidades.filter((c) => c.checked).length === 1;
  for (const c of especialidades) c.disabled = unica && c.checked;
  const nota = $('fieldset .apoio', ficha);
  nota.textContent = [unica && 'Pelo menos uma fica ligada.', !regras.geral && 'Sem Odontologia geral, dente quebrado não é tratado como urgência: sai da fila e fica com a Lia.'].filter(Boolean).join(' ');
  nota.hidden = !nota.textContent;

  const botao = (texto, como, forte) => el('button', { type: 'button', class: forte ? 'botao forte' : 'botao', click: umToque(() => ensinar(como)) }, texto);
  const [titulo, apoio, ...botoes] = {
    '': ['A Lia pediu sua ajuda', 'Convênio Amil Dental', botao('Responder e ensinar ao Agente', 'todos', true), botao('Só para este paciente', 'so')],
    todos: ['Ficou guardado na sua ficha', 'A Paula já recebeu, e quem perguntar depois também recebe.', botao('Desfazer', '')],
    so: ['Valeu só para a Paula', 'Ela já recebeu. Quem perguntar depois chega até você.', botao('Desfazer', '')],
  }[regras.amil];
  tela.ensinar.replaceChildren(el('h3', null, titulo), el('p', null, apoio), el('p', { class: 'resposta' }, AMIL), ...botoes);
}

function desenharConversa() {
  const { paciente, pergunta } = CENAS[aberta];
  const { fala, depois, motivo, porque } = decisao(aberta);
  const antes = $('.fio', tela.conv)?.textContent;
  const daLia = (texto) => el('li', { class: 'fala lia' }, el('p', { class: 'balao' }, texto), el('p', { class: 'fala-pe' }, el('b', null, 'Lia'), /R\$/.test(texto) && ', com valor de exemplo'));
  tela.conv.replaceChildren(
    el('div', { class: 'conv-topo' }, el('h3', null, paciente), el('p', null, motivo ? 'Esperando você' : 'A Lia está cuidando')),
    el('ol', { class: 'fio' }, el('li', { class: 'fala' }, el('p', { class: 'balao' }, pergunta)), daLia(fala), depois && daLia(depois)),
    el('p', { class: 'porque' }, el('b', null, porque[0]), ` ${porque[1]}`),
  );
  const fio = $('.fio', tela.conv);
  if (mexeu && fio.textContent !== antes) mover(fio.lastElementChild, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 180);
}

/** Onde está cada paciente dentro da fila, mesmo no meio de um movimento. */
function lugares() {
  const { top } = tela.fila.getBoundingClientRect();
  return new Map($$('.item', tela.fila).map((i) => [i.dataset.cena, i.getBoundingClientRect().top - top]));
}

function desenharFila() {
  const todas = [...chegaram].map((cena) => ({ cena, ...CENAS[cena], ...decisao(cena) })).filter((x) => x.fala);
  const item = ({ cena, paciente, pergunta, ha, fala, depois, motivo }) =>
    el(
      'li',
      null,
      el(
        'button',
        { type: 'button', class: 'item', 'data-cena': cena, 'data-motivo': motivo, 'aria-current': cena === aberta && 'true', click: umToque(() => abrirDaFila(cena)) },
        el('span', { class: 'item-topo' }, el('b', null, paciente), el('span', null, cena === recente ? 'agora' : ha)),
        motivo && el('span', { class: 'item-motivo' }, el('span', { class: `etq n${MOTIVOS[motivo].nivel}` }, icone(motivo), MOTIVOS[motivo].nome)),
        el('span', { class: 'item-texto uma' }, motivo ? `“${pergunta}”` : `Lia: ${depois || fala}`),
      ),
    );
  const esperando = todas.filter((x) => x.motivo).sort((a, b) => MOTIVOS[a.motivo].nivel - MOTIVOS[b.motivo].nivel);
  const cuidando = todas.filter((x) => !x.motivo).sort((a, b) => (b.cena === recente) - (a.cena === recente));
  const antes = lugares();
  tela.fila.replaceChildren(
    el('h3', null, 'Esperando você ', el('span', { class: 'num' }, String(esperando.length))),
    esperando.length ? el('ul', null, esperando.map(item)) : el('p', { class: 'vazia' }, 'Ninguém agora.'),
    el('h3', { class: 'quieto' }, 'A Lia está cuidando ', el('span', { class: 'num' }, String(cuidando.length))),
    el('ul', null, cuidando.map(item)),
  );
  if (!mexeu) return;
  const agora = lugares();
  for (const i of $$('.item', tela.fila)) {
    const [de, para] = [antes, agora].map((l) => l.get(i.dataset.cena));
    if (de === undefined) mover(i, SURGIR, 180, 60);
    else if (Math.abs(de - para) > 1) mover(i, [{ transform: `translateY(${de - para}px)` }, { transform: 'none' }], 280, 60);
  }
}

function desenharPainel() {
  const conversas = [...chegaram].map((cena) => ({ ...CENAS[cena], ...decisao(cena, mexeu ? regras : daAbertura) })).filter((x) => x.fala);
  const esperando = conversas.filter((x) => x.motivo).length;
  $('.painel-frase').textContent = `Chegaram ${conversas.length} mensagens, e ${esperando} ${esperando === 1 ? 'espera' : 'esperam'} você. A Lia atendeu sozinha`;
  $('.painel-numero').replaceChildren(el('b', null, String(conversas.filter((x) => !x.motivo && !x.depois).length)), ` de ${conversas.length} conversas`);
  $('.painel-rotulo').textContent = mexeu ? 'Números do exemplo e dos seus testes.' : 'Números do exemplo.';
  $('.painel-origem ul').replaceChildren(...conversas.map((x) => el('li', null, el('b', null, x.paciente), ` “${x.pergunta}” `, el('span', null, x.motivo ? `Esperando você: ${MOTIVOS[x.motivo].nome}` : x.depois ? 'Você respondeu' : 'A Lia respondeu'))));
}

function desenhar() {
  const foco = document.activeElement?.closest('.ficha .item')?.dataset.cena;
  desenharControle();
  desenharConversa();
  desenharFila();
  desenharPainel();
  for (const a of $$('[data-comeco]')) a.href = `https://wa.me/${publica.whatsapp}?text=${encodeURIComponent(mensagemPronta(a.dataset.comeco))}`;
  if (foco) $(`.item[data-cena="${foco}"]`, tela.fila)?.focus({ preventScroll: true });
}

for (const b of tela.abas) b.addEventListener('click', () => trocarAba(b.dataset.aba));
$('.abas', ficha).addEventListener('keydown', (e) => {
  const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!passo) return;
  e.preventDefault();
  const nova = tela.abas[(tela.abas.findIndex((b) => b.dataset.aba === aba) + passo + tela.abas.length) % tela.abas.length];
  trocarAba(nova.dataset.aba);
  nova.focus();
});
$('.controle', ficha).addEventListener('change', ({ target }) => {
  regras[target.name] = target.type === 'radio' ? target.value : target.checked;
  mudouPreco ||= target.name === 'valores';
  chegar({ valores: 'preco', geral: 'preco', hof: 'botox', pediatria: 'crianca' }[target.name]);
});

// ---------------------------------------------------------------------------------------------- a fila, com um clique

const filaDaRotina = $('#fila-rotina');
filaDaRotina.addEventListener(
  'click',
  umToque(({ target }) => {
    const item = target.closest('button') && target.closest('.item');
    if (!item) return;
    const nome = $('b', item).textContent;
    const [proximo] = $$('.item', filaDaRotina).filter((x) => x !== item);
    const de = proximo?.getBoundingClientRect().top;
    item.remove();
    if (proximo) mover(proximo, [{ transform: `translateY(${de - proximo.getBoundingClientRect().top}px)` }, { transform: 'none' }], 280);
    const faltam = $$('.item', filaDaRotina).length;
    $('.num', filaDaRotina).textContent = String(faltam);
    const saiu = $('.saiu', filaDaRotina);
    saiu.textContent = `${nome} saiu da fila: ${target.closest('button').textContent.toLowerCase()}.`;
    ($('button', filaDaRotina) ?? saiu).focus({ preventScroll: true });
  }),
);

// ---------------------------------------------------------------------------------------------------------- a oferta

let publica = null;
try {
  publica = JSON.parse($('#oferta-publicada').textContent);
} catch {
  // Sem a cópia, a página fica sem a oferta: melhor do que mostrar um preço que não vale.
}
/** As frases e a minuta que vêm do termo só valem para a oferta com que ele foi gerado. */
const termoEmDia = publica && RETRATO === JSON.stringify(Object.fromEntries(Object.keys(JSON.parse(RETRATO)).map((k) => [k, publica[k]])));

const QUERO_CONVERSAR = 'Oi! Testei as regras na página e quero conversar sobre a assistente para a minha clínica.';
const QUERO_A_PROVA = 'Oi! Quero a prova ao vivo de 3 minutos, com as minhas perguntas.';
const mensagemPronta = (comeco = QUERO_CONVERSAR) =>
  [
    comeco,
    clinica && `Clínica: ${clinica}`,
    `Especialidades: ${especialidades.filter((c) => regras[c.name]).map((c) => c.nextElementSibling.textContent).join(', ')}`,
    mudouPreco && `Preço pelo WhatsApp: ${$(`[value=${regras.valores}] + span`, ficha).textContent.toLowerCase()}`,
  ]
    .filter(Boolean)
    .join('\n');

async function copiar(texto, botao) {
  let foi = true;
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const campo = el('textarea', { readonly: '', 'aria-hidden': 'true' });
    campo.value = texto;
    botao.after(campo);
    campo.select();
    foi = document.execCommand('copy');
    campo.remove();
  }
  botao.textContent = foi ? 'Copiada. Agora é só colar na conversa' : 'Não deu para copiar neste navegador';
}

function desenharOferta() {
  const { oferta, prazo, condicaoDoPrazo, responsavel, produto, whatsapp } = publica;
  const por = (seletor, texto) => {
    const e = $(seletor);
    e.textContent = texto;
    e.hidden = !texto;
  };
  const doTermo = (texto) => (termoEmDia && texto ? ` ${texto}` : '');
  por('.nossa-parte', `Nossa parte: configurar tudo em ${prazo}.`);
  por('.condicao-prazo', condicaoDoPrazo.replace(/^Conta/, 'O prazo conta'));
  por('#titulo-oferta', oferta.nome);
  $('.preco').hidden = !oferta.preco;
  por('.preco strong', oferta.preco);
  por('.preco span', oferta.precoApoio);
  por('.parcelado', oferta.parcelado);
  por('.vagas', oferta.vagas);
  por('.quem', responsavel && `Quem responde é ${responsavel}, do ${produto}.`);
  $('.itens').replaceChildren(...linhas(oferta.itens));
  $('.condicoes').replaceChildren(
    ...linhas([
      ['Pagamento no Pix', oferta.entrada && oferta.entrada + doTermo(ATRASO)],
      ['Renovação', oferta.depois],
      ['Mensagens', oferta.tarifa],
      ['Conversas', oferta.conversa, doTermo(EXCEDENTE)],
      ['Garantia', oferta.garantia],
      ['Se quiser sair', oferta.saida, doTermo(CONTAGEM) + doTermo(DEVOLUCAO) + doTermo(SEU_NUMERO)],
    ]),
  );
  const conversar = (texto, comeco, classe) => el('a', { class: classe, target: '_blank', rel: 'noopener', 'data-comeco': comeco }, texto);
  if (whatsapp) $('.prova').replaceWith(conversar($('.prova').textContent, QUERO_A_PROVA, 'prova'));
  // Sem número, nada de conversa com número inventado: a pessoa responde por onde o link chegou.
  $('.chamada').replaceChildren(
    ...(whatsapp
      ? [conversar(oferta.botao, QUERO_CONVERSAR, 'botao forte')]
      : [
          el('p', null, 'Para conversar, responda à mensagem que trouxe você até aqui.'),
          el('button', { type: 'button', class: 'botao forte', click: (e) => copiar(mensagemPronta(), e.currentTarget) }, 'Copiar mensagem pronta'),
          location.hostname === '127.0.0.1' && el('p', { class: 'so-aqui' }, 'Só aparece neste computador: falta o seu WhatsApp. Preencha em “Seus dados”, no cockpit, ou em whatsappComercial, no arquivo gtm/oferta-config.js.'),
        ].filter(Boolean)),
  );
}

// ------------------------------------------------------------------------------------------- a gaveta: termo e ética

const gaveta = $('.gaveta');
const veu = $('.veu');
let quemAbriu = null;
let saindo = null;
/** Voltas que esta página pediu ao navegador: chegam depois, com a gaveta já fechada, e não fecham outra. */
let voltas = 0;

const paragrafo = (bloco) => (bloco.lista ? el('ul', null, bloco.lista.map(([papel, quem]) => el('li', null, el('b', null, papel), `: ${quem}`))) : el('p', null, bloco));
const clausula = ([titulo, blocos], i) => el('section', null, el('h3', null, typeof i === 'number' ? `${i + 1}. ${titulo}` : titulo), blocos.map(paragrafo));

const CONTEUDO = {
  async termo() {
    if (!termoEmDia) return ['Termo de Adesão', el('p', null, 'A oferta mudou há pouco. Peça a minuta de agora pelo WhatsApp.')];
    const { TERMO } = await import('./termo.js');
    // O nome de quem vende já é público na oferta. Documento, cidade e telefone entram só na assinatura.
    const comNome = ([rotulo, valor]) => [rotulo, (rotulo === 'Nome' && publica.responsavel) || valor];
    const parte = ([nome, como, dados]) => el('section', null, el('h3', null, `${nome}, ${como}`), el('dl', { class: 'curta' }, linhas(dados.map(comNome))));
    return [TERMO.titulo, el('p', null, `${TERMO.subtitulo}. Minuta para leitura: o que falta é preenchido na assinatura.`), ...TERMO.partes.map(parte), ...TERMO.clausulas.map(clausula)];
  },
  async etica() {
    const { TERMO } = await import('./termo.js');
    const dados = TERMO.clausulas.filter(([titulo]) => /dados/i.test(titulo));
    return ['Ética e dados dos pacientes', $('#etica').content.cloneNode(true), ...dados.map((c) => clausula(c))];
  },
};

async function abrirGaveta(qual, botao) {
  quemAbriu = botao;
  const [titulo, ...corpo] = await CONTEUDO[qual]().catch(() => ['Não deu para abrir', el('p', null, 'A internet falhou. Feche e tente de novo.')]);
  $('h2', gaveta).textContent = titulo;
  $('.corpo', gaveta).replaceChildren(...corpo);
  $('.corpo', gaveta).scrollTop = 0;
  saindo?.cancel();
  gaveta.hidden = veu.hidden = false;
  mover(veu, SURGIR, 200);
  mover(gaveta, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 300);
  document.documentElement.classList.add('com-gaveta');
  gaveta.focus({ preventScroll: true });
  // No celular a gaveta ocupa a tela inteira, e o gesto de fechar é o de voltar: ele não pode sair da página.
  if (!history.state?.gaveta) history.pushState({ gaveta: true }, '');
}

function fecharGaveta() {
  if (!document.documentElement.classList.contains('com-gaveta')) return;
  document.documentElement.classList.remove('com-gaveta');
  quemAbriu?.focus({ preventScroll: true });
  const guardar = () => (gaveta.hidden = veu.hidden = true);
  // Só o fim: a saída parte de onde a gaveta estiver, mesmo no meio da entrada.
  mover(veu, [{ opacity: 0 }], 160);
  saindo = mover(gaveta, [{ transform: 'translateX(100%)' }], 160);
  if (saindo) saindo.onfinish = guardar;
  else guardar();
}

function fecharEVoltar() {
  fecharGaveta();
  if (!history.state?.gaveta) return;
  voltas++;
  history.back();
}
addEventListener('popstate', () => (voltas ? voltas-- : fecharGaveta()));

for (const b of $$('[data-gaveta]')) b.addEventListener('click', umToque(() => abrirGaveta(b.dataset.gaveta, b)));
$('.gaveta-fechar').addEventListener('click', fecharEVoltar);
veu.addEventListener('click', umToque(fecharEVoltar));
gaveta.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return fecharEVoltar();
  if (e.key !== 'Tab') return;
  const paradas = $$('button, a[href], .corpo', gaveta);
  const ponta = e.shiftKey ? paradas[0] : paradas[paradas.length - 1];
  if (document.activeElement !== ponta && !(e.shiftKey && document.activeElement === gaveta)) return;
  e.preventDefault();
  (e.shiftKey ? paradas[paradas.length - 1] : paradas[0]).focus();
});

// ------------------------------------------------------------------------------------------------------------ começo

for (const e of $$('.precisa-de-script')) e.hidden = false;
$('.painel-origem').open = matchMedia('(min-width: 1100px)').matches; // no computador há espaço para a conta à vista
if (publica) desenharOferta();
else $('.oferta').hidden = true;
desenhar();
