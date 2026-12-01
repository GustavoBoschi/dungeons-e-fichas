import { Magia, Personagem } from '../modelos/personagem';
import { ATRIBUTOS } from './atributos';
import {
  ataqueDeMagia,
  bonusDeAtaque,
  cdDeMagia,
  expressaoDeDano,
  formatarBonus,
} from './calculos';
import { corDaMagia } from './cores-padrao';
import { danoDaMagia, livresDe, nomeDoNivel } from './magias';
import { htmlParaTexto, resumir } from './texto-rico';
import { usosMaximos } from './usos';

/** Os tipos de ação de um turno de D&D 5e. */
export type TipoAcao = 'acao' | 'bonus' | 'movimento' | 'reacao' | 'livre';

export const TIPOS_DE_ACAO: readonly {
  id: TipoAcao;
  nome: string;
  curto: string;
  pergunta: string;
}[] = [
  { id: 'acao', nome: 'Ação', curto: 'Ação', pergunta: 'O que dá para fazer com a sua ação' },
  {
    id: 'bonus',
    nome: 'Ação bônus',
    curto: 'Bônus',
    pergunta: 'O que dá para fazer com a ação bônus',
  },
  { id: 'movimento', nome: 'Movimento', curto: 'Movimento', pergunta: 'Como usar o seu movimento' },
  {
    id: 'reacao',
    nome: 'Reação',
    curto: 'Reação',
    pergunta: 'O que dá para fazer com a reação (uma por rodada, até fora do seu turno)',
  },
  { id: 'livre', nome: 'Livre', curto: 'Livre', pergunta: 'O que dá para fazer de graça' },
];

export interface OpcaoDoTurno {
  /** Único na lista: o tipo e o id do que foi usado. */
  chave: string;
  origem: 'ataque' | 'magia' | 'habilidade' | 'regra';
  nome: string;
  detalhe: string;
  /** Id do ataque, magia ou habilidade da ficha. */
  ref?: string;
  /** Nível de espaço que a magia gastaria (o menor livre a partir do nível dela). */
  nivelDoEspaco?: number;
  /** Por que não dá para usar agora (sem usos, sem espaços). */
  indisponivel?: string;
  /** Ataques: os números do bloco (acerto, dano e o tipo de dano, como escrito na ficha). */
  ataque?: { acerto: string; dano: string; tipo: string };
  /** Habilidades com usos: quantos restam de quantos. */
  usos?: { restam: number; max: number };
  /** Habilidades: a origem, o ícone e a cor escolhidos (vazios = os da origem). */
  aparencia?: { origem: string; icone: string; cor: string };
  /** O texto completo (HTML do editor) da habilidade ou magia, para abrir pelo cartão. */
  descricao?: string;
  /** Magias: a escola (o ícone do cartão) e os números do efeito, no nível do espaço que ela gastaria. */
  magia?: EfeitoNoCartao;
  /** Ataques e magias: a cor escolhida para o cartão (vazia = a de destaque). */
  cor?: string;
  /** Regras básicas: o ícone da regra. */
  icone?: string;
}

export interface EfeitoNoCartao {
  escola: string;
  /** Ícone escolhido para a magia ('' = o da escola). */
  icone: string;
  /** 'acerto' (ataque de magia), 'CD' (teste de resistência) ou '' (sem teste). */
  rotulo: string;
  /** "+7" ou "15 DES". */
  valor: string;
  /** Expressão do dano ou da cura; vazia sem dados. */
  dano: string;
  cura: boolean;
  tipo: string;
}

/** Os números que o cartão mostra: o teste (ataque ou CD), o dano ou a cura no nível do espaço, e o tipo. */
export function efeitoNoCartao(p: Personagem, mg: Magia, nivelDoEspaco = mg.nivel): EfeitoNoCartao {
  let rotulo = '';
  let valor = '';
  if (mg.efeito === 'ataque') {
    const bonus = ataqueDeMagia(p);
    rotulo = 'acerto';
    valor = bonus === null ? '—' : formatarBonus(bonus);
  } else if (mg.efeito === 'resistencia') {
    const cd = cdDeMagia(p);
    const atributo = ATRIBUTOS.find((a) => a.id === mg.resistencia)?.abrev ?? '';
    rotulo = 'CD';
    valor = `${cd ?? '—'}${atributo ? ' ' + atributo : ''}`;
  }
  const cura = mg.efeito === 'cura';
  return {
    escola: mg.escola,
    icone: mg.icone,
    rotulo,
    valor,
    dano: danoDaMagia(p, mg, nivelDoEspaco),
    cura,
    tipo: cura ? '' : mg.tipoDano,
  };
}

interface Regra {
  nome: string;
  /** Nome do ícone no game-icons (desenhos em `componentes/icones-regras.ts`). */
  icone: string;
  detalhe: string;
}

/** As ações que qualquer personagem pode fazer, pelas regras básicas (em palavras nossas, curtas). */
export const REGRAS_BASICAS: Record<TipoAcao, readonly Regra[]> = {
  acao: [
    {
      nome: 'Disparada',
      icone: 'sprint',
      detalhe: 'Ganha movimento extra igual ao seu deslocamento neste turno.',
    },
    {
      nome: 'Desengajar',
      icone: 'exit-door',
      detalhe: 'Seu movimento não provoca ataques de oportunidade neste turno.',
    },
    {
      nome: 'Esquivar',
      icone: 'dodging',
      detalhe:
        'Até o seu próximo turno, ataques contra você têm desvantagem e você tem vantagem nas resistências de Destreza.',
    },
    {
      nome: 'Ajudar',
      icone: 'shaking-hands',
      detalhe: 'Um aliado ganha vantagem no próximo teste ou ataque contra um alvo perto de você.',
    },
    {
      nome: 'Esconder',
      icone: 'hidden',
      detalhe: 'Faz um teste de Furtividade para ficar escondido.',
    },
    {
      nome: 'Preparar',
      icone: 'hourglass',
      detalhe:
        'Escolhe um gatilho e o que fazer quando ele acontecer; quando acontecer, usa a sua reação.',
    },
    {
      nome: 'Procurar',
      icone: 'magnifying-glass',
      detalhe: 'Procura algo com um teste de Percepção ou Investigação.',
    },
    {
      nome: 'Usar um objeto',
      icone: 'drink-me',
      detalhe:
        'Usa um objeto que precisa de atenção, como beber uma poção ou acionar um mecanismo.',
    },
  ],
  bonus: [
    {
      nome: 'Ataque com a outra mão',
      icone: 'crossed-sabres',
      detalhe:
        'Se atacou com uma arma leve, ataca com outra arma leve na outra mão (sem somar o modificador positivo ao dano).',
    },
  ],
  movimento: [
    {
      nome: 'Andar',
      icone: 'walk',
      detalhe: 'Pode dividir o movimento: andar, agir e andar o resto.',
    },
    {
      nome: 'Levantar-se',
      icone: 'person',
      detalhe: 'Sair do chão custa metade do seu deslocamento.',
    },
    {
      nome: 'Terreno difícil, escalar, nadar',
      icone: 'mountain-climbing',
      detalhe: 'Cada metro custa 2 metros de movimento.',
    },
    {
      nome: 'Saltar',
      icone: 'jump-across',
      detalhe:
        'Com corrida, salta em distância até o seu valor de Força em pés (cerca de 0,3 m por ponto).',
    },
  ],
  reacao: [
    {
      nome: 'Ataque de oportunidade',
      icone: 'sword-clash',
      detalhe: 'Quando um inimigo sai do seu alcance, faz um ataque corpo a corpo contra ele.',
    },
    {
      nome: 'Ação preparada',
      icone: 'stopwatch',
      detalhe: 'Faz o que você preparou com a ação Preparar, quando o gatilho acontece.',
    },
  ],
  livre: [
    {
      nome: 'Interagir com um objeto',
      icone: 'wooden-door',
      detalhe: 'Um por turno: sacar ou guardar uma arma, abrir uma porta, pegar algo do chão.',
    },
    { nome: 'Falar', icone: 'talk', detalhe: 'Frases curtas, até fora do seu turno.' },
    {
      nome: 'Soltar algo',
      icone: 'drop-weapon',
      detalhe: 'Largar o que está segurando não custa nada.',
    },
  ],
};

/** Minúsculas e sem acentos, para achar "ação bônus" escrito de qualquer jeito. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Em que tipos de ação um texto (tempo de conjuração, descrição de habilidade) se encaixa. */
export function tiposNoTexto(texto: string): TipoAcao[] {
  const t = normalizar(texto);
  const tipos: TipoAcao[] = [];
  if (/\bacao\b(?!\s+bonus)/.test(t)) tipos.push('acao');
  if (/\bacao\s+bonus\b/.test(t)) tipos.push('bonus');
  if (/\breac(ao|oes)\b/.test(t)) tipos.push('reacao');
  return tipos;
}

/**
 * O tipo de ação que a magia gasta, pelo tempo de conjuração (vazio vale uma ação, como a maioria). null quando o
 * tempo é longo (1 minuto, 1 hora) e não cabe num turno.
 */
export function tipoDaMagia(mg: Magia): TipoAcao | null {
  if (!mg.tempo.trim()) return 'acao';
  return tiposNoTexto(mg.tempo)[0] ?? null;
}

/** Metros do deslocamento escrito na ficha ("9 m", "9m", "30 pés" → 9). null se não der para ler. */
export function metrosDeDeslocamento(texto: string): number | null {
  const t = normalizar(texto).replace(',', '.');
  const m = /(\d+(?:\.\d+)?)\s*(m\b|metros?|pes|ft|feet|')?/.exec(t);
  if (!m) return null;
  const valor = Number(m[1]);
  const emPes = m[2] === 'pes' || m[2] === 'ft' || m[2] === 'feet' || m[2] === "'";
  // 5 pés = 1,5 m, como no livro.
  return emPes ? Math.round((valor / 5) * 1.5 * 10) / 10 : valor;
}

/** O menor nível com espaço livre a partir do nível da magia; null se não houver. */
function espacoLivre(p: Personagem, nivelDaMagia: number): number | null {
  for (let n = Math.max(1, nivelDaMagia); n <= 9; n++) {
    if (livresDe(p.magias.espacos[n - 1]) > 0) return n;
  }
  return null;
}

/** Tudo o que o personagem pode fazer com um tipo de ação, tirado da própria ficha e das regras básicas. */
export function opcoesDoTurno(p: Personagem, tipo: TipoAcao): OpcaoDoTurno[] {
  const opcoes: OpcaoDoTurno[] = [];

  if (tipo === 'acao') {
    for (const at of p.ataques) {
      if (!at.nome.trim() && !at.dano.trim()) continue;
      const dano = expressaoDeDano(p, at);
      opcoes.push({
        chave: `ataque:${at.id}`,
        origem: 'ataque',
        nome: at.nome || 'Ataque',
        detalhe: '',
        ataque: { acerto: formatarBonus(bonusDeAtaque(p, at)), dano: dano || '—', tipo: at.tipo },
        cor: at.cor,
        ref: at.id,
      });
    }
  }

  if (tipo === 'acao' || tipo === 'bonus' || tipo === 'reacao') {
    for (const mg of p.magias.conhecidas) {
      if (!mg.nome.trim() || (mg.nivel > 0 && !mg.preparada)) continue;
      if (tipoDaMagia(mg) !== tipo) continue;
      const nivel = mg.nivel === 0 ? 0 : espacoLivre(p, mg.nivel);
      opcoes.push({
        chave: `magia:${mg.id}`,
        origem: 'magia',
        nome: mg.nome,
        detalhe:
          mg.nivel === 0
            ? 'Truque'
            : nivel
              ? `Gasta um espaço de ${nomeDoNivel(nivel)}`
              : nomeDoNivel(mg.nivel),
        ref: mg.id,
        magia: efeitoNoCartao(p, mg, nivel ?? mg.nivel),
        cor: corDaMagia(mg.cor, mg.escola),
        nivelDoEspaco: nivel ?? undefined,
        descricao: htmlParaTexto(mg.descricao) ? mg.descricao : undefined,
        indisponivel: mg.nivel > 0 && nivel === null ? 'Sem espaços de magia livres' : undefined,
      });
    }

    for (const h of p.habilidades) {
      if (!h.nome.trim()) continue;
      const texto = `${h.nome} ${h.resumo} ${htmlParaTexto(h.descricao)}`;
      if (!tiposNoTexto(texto).includes(tipo)) continue;
      const max = usosMaximos(p, h);
      const restam = max !== null ? Math.max(0, max - h.usosGastos) : null;
      opcoes.push({
        chave: `habilidade:${h.id}`,
        origem: 'habilidade',
        nome: h.nome,
        detalhe: resumir(h.resumo, h.descricao, 90),
        usos: max !== null && restam !== null ? { restam, max } : undefined,
        aparencia: { origem: h.origem, icone: h.icone, cor: h.cor },
        descricao: htmlParaTexto(h.descricao) ? h.descricao : undefined,
        ref: h.id,
        indisponivel: restam === 0 ? 'Sem usos (recupera no descanso)' : undefined,
      });
    }
  }

  for (const r of REGRAS_BASICAS[tipo]) {
    opcoes.push({
      chave: `regra:${tipo}:${r.nome}`,
      origem: 'regra',
      nome: r.nome,
      detalhe: r.detalhe,
      icone: r.icone,
    });
  }
  return opcoes;
}
