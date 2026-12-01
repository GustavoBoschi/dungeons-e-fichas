import { ATRIBUTOS, Atributo, PERICIAS, PericiaId } from '../regras/atributos';
import { textoParaHtml } from '../regras/texto-rico';

/** 0 = sem proficiência, 1 = proficiente, 2 = especialista (dobra o bônus). */
export type NivelPericia = 0 | 1 | 2;

export interface Ataque {
  id: string;
  nome: string;
  /** Atributo somado ao acerto e, se `danoComMod`, ao dano. */
  atributo: Atributo | 'nenhum';
  proficiente: boolean;
  bonusAjuste: number;
  /** Expressão de dados do dano, sem o modificador (ex.: `1d10`). */
  dano: string;
  danoComMod: boolean;
  tipo: string;
  /** Cor do cartão no turno (um id de CORES_DAS_ROLAGENS); vazia = a cor de destaque do tema. */
  cor: string;
}

export type OrigemHabilidade = 'raca' | 'classe' | 'talento' | 'outra';

export type CategoriaDeItem = 'arma' | 'armadura' | 'consumivel' | 'aventura' | 'tesouro' | 'outro';

/** Um item do inventário. */
export interface Item {
  id: string;
  nome: string;
  quantidade: number;
  /** Peso de uma unidade, em kg; null = não conta. */
  peso: number | null;
  categoria: CategoriaDeItem;
  /** Vestido ou empunhado (armas e armaduras); guardado = false. */
  equipado: boolean;
  nota: string;
  /** Id de ICONES_DE_ITEM. */
  icone: string;
}
export type Recarga = '' | 'curto' | 'longo';

export interface Habilidade {
  id: string;
  nome: string;
  origem: OrigemHabilidade;
  /** Texto curto do cartão; vazio = começo da descrição. */
  resumo: string;
  /** HTML do editor (negrito, cores, listas). Sempre exibido pelo sanitizador do Angular. */
  descricao: string;
  /** Usos escritos à mão (quando `usosRegra` é ''); null = sem limite. */
  usosMax: number | null;
  /** De onde vem o número de usos: '' = escrito; ou uma regra (proficiência, nível, modificador...). Ver regras/usos.ts. */
  usosRegra: string;
  usosGastos: number;
  recarga: Recarga;
  /** Ícone escolhido (id de ICONES_DE_HABILIDADE); '' = o padrão da origem. */
  icone: string;
  /** Cor escolhida (id de CORES_DAS_ROLAGENS); '' = a cor da origem. */
  cor: string;
  /** Id da habilidade no catálogo do livro de onde ela veio; '' = escrita pela pessoa. */
  catalogo: string;
}

export interface Magia {
  id: string;
  nome: string;
  /** 0 = truque. */
  nivel: number;
  escola: string;
  tempo: string;
  alcance: string;
  componentes: string;
  duracao: string;
  concentracao: boolean;
  ritual: boolean;
  resumo: string;
  /** HTML do editor. */
  descricao: string;
  preparada: boolean;
  /** Como a magia acerta: ataque de magia, teste de resistência do alvo, dano sem teste, cura ou '' (sem números). */
  efeito: EfeitoDeMagia;
  /** Atributo do teste de resistência (quando `efeito` é 'resistencia'). */
  resistencia: Atributo | '';
  /** Quem passa no teste de resistência sofre metade do dano. */
  metade: boolean;
  /** Dados do dano ou da cura no nível da magia (ex.: `8d6`). */
  dano: string;
  tipoDano: string;
  /**
   * Dados a mais: por nível de espaço acima do da magia; nos truques, a cada patamar de nível do personagem
   * (5, 11 e 17).
   */
  danoPorNivel: string;
  /** Soma o modificador da habilidade de conjuração ao dano ou à cura. */
  somarMod: boolean;
  /** Id da magia no catálogo do livro de onde ela veio; '' = escrita pela pessoa. */
  catalogo: string;
  /** Cor do ícone e da carta (um id de CORES_DAS_ROLAGENS); vazia = a cor da escola. */
  cor: string;
  /** Ícone escolhido (id de ICONES_DE_HABILIDADE); '' = o da escola. */
  icone: string;
}

export type EfeitoDeMagia = '' | 'ataque' | 'resistencia' | 'dano' | 'cura';

export interface EspacoMagia {
  total: number | null;
  usados: number;
}

export interface Personagem {
  versao: 2;
  id: string;
  criadoEm: number;
  atualizadoEm: number;

  nome: string;
  classe: string;
  /** Nível total do personagem: define o bônus de proficiência. */
  nivel: number | null;
  antecedente: string;
  jogador: string;
  raca: string;
  tendencia: string;
  xp: string;

  atributos: Record<Atributo, number | null>;
  salvaguardas: Record<Atributo, { proficiente: boolean; ajuste: number }>;
  pericias: Record<PericiaId, { nivel: NivelPericia; ajuste: number }>;
  /** Metade do bônus de proficiência em testes de atributo sem proficiência (ex.: Versatilidade do Bardo). */
  meiaProficiencia: boolean;

  inspiracao: boolean;
  /** Cor desta ficha no chat de rolagens ('' = sem cor), uma de CORES_DAS_ROLAGENS. */
  corRolagens: string;
  ajusteProficiencia: number;
  ajusteIniciativa: number;
  ajustePassiva: number;

  /** CA base escrita à mão (outras regras, como a Defesa sem Armadura); null = calculada pela armadura. */
  ca: number | null;
  /** Armadura vestida (id de ARMADURAS); '' = sem armadura (10 + Destreza). */
  armadura: string;
  escudo: boolean;
  /** Magias e outros efeitos que somam na CA. */
  caEfeitos: number;
  deslocamento: string;
  pvMax: number | null;
  pvAtual: number | null;
  pvTemp: number | null;
  dadosVidaTotal: string;
  dadosVidaAtual: string;
  morte: { sucessos: number; fracassos: number };
  /** Ordem dos cartões do bloco Seu turno, arrumada arrastando (chaves das opções); o que não está nela vai para o fim. */
  ordemDoTurno: string[];
  /**
   * O que já foi usado no turno atual (o bloco Turno da aba Combate). Fica na ficha para o mestre ver na
   * mesa; "Novo turno" zera. `movimento` são os metros já andados; `disparada` dobra o deslocamento do turno.
   */
  turno: {
    acao: boolean;
    bonus: boolean;
    reacao: boolean;
    livre: boolean;
    movimento: number;
    disparada: boolean;
    /** Chaves das opções escolhidas neste turno (ataque, magia, habilidade ou regra). */
    escolhas: string[];
  };

  tracos: string;
  ideais: string;
  ligacoes: string;
  defeitos: string;

  ataques: Ataque[];
  ataquesNotas: string;
  idiomas: string;
  /** Anotações livres do inventário (antes da lista de itens, era todo o equipamento escrito). */
  equipamento: string;
  itens: Item[];
  moedas: {
    pc: number | null;
    pp: number | null;
    pe: number | null;
    po: number | null;
    pl: number | null;
  };
  habilidades: Habilidade[];

  detalhes: {
    idade: string;
    altura: string;
    peso: string;
    olhos: string;
    pele: string;
    cabelos: string;
    aparenciaImagem: string;
    /** HTML do editor. */
    aparencia: string;
    aliados: string;
    simboloNome: string;
    simboloImagem: string;
    /** HTML do editor. */
    historia: string;
    outrasCaracteristicas: string;
    tesouro: string;
  };

  magias: {
    classe: string;
    habilidade: Atributo | '';
    ajusteCd: number;
    ajusteAtaque: number;
    /** Índice 0 = espaços de 1º nível; sempre 9 posições. */
    espacos: EspacoMagia[];
    conhecidas: Magia[];
    /** Id da magia em que o personagem está concentrado; '' = nenhuma. */
    concentrando: string;
    /** Limite de magias preparadas escrito à mão (quando `preparadasRegra` é ''); null = sem limite. */
    preparadasMax: number | null;
    /** De onde vem o limite de preparadas: '' = escrito; ou uma regra (ver regras/magias.ts). */
    preparadasRegra: string;
  };
}

/**
 * A paleta das cores que a pessoa escolhe (cartões de ataque, habilidades, magias e a sua cor no chat de rolagens), em
 * ordem de matiz. O tom de cada uma vem do tema, para combinar com o fundo escuro ou claro.
 */
export const CORES_DAS_ROLAGENS: readonly { id: string; nome: string }[] = [
  { id: 'vermelho', nome: 'Vermelho' },
  { id: 'carmim', nome: 'Carmim' },
  { id: 'coral', nome: 'Coral' },
  { id: 'salmao', nome: 'Salmão' },
  { id: 'laranja', nome: 'Laranja' },
  { id: 'ambar', nome: 'Âmbar' },
  { id: 'dourado', nome: 'Dourado' },
  { id: 'oliva', nome: 'Oliva' },
  { id: 'lima', nome: 'Lima' },
  { id: 'verde', nome: 'Verde' },
  { id: 'esmeralda', nome: 'Esmeralda' },
  { id: 'turquesa', nome: 'Turquesa' },
  { id: 'ciano', nome: 'Ciano' },
  { id: 'celeste', nome: 'Celeste' },
  { id: 'azul', nome: 'Azul' },
  { id: 'anil', nome: 'Anil' },
  { id: 'violeta', nome: 'Violeta' },
  { id: 'roxo', nome: 'Roxo' },
  { id: 'ameixa', nome: 'Ameixa' },
  { id: 'magenta', nome: 'Magenta' },
  { id: 'rosa', nome: 'Rosa' },
  { id: 'marrom', nome: 'Marrom' },
  { id: 'ardosia', nome: 'Ardósia' },
  { id: 'cinza', nome: 'Cinza' },
];

export function novoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function ataqueVazio(): Ataque {
  return {
    id: novoId(),
    nome: '',
    atributo: 'for',
    proficiente: true,
    bonusAjuste: 0,
    dano: '',
    danoComMod: true,
    tipo: '',
    cor: '',
  };
}

export function habilidadeVazia(origem: OrigemHabilidade = 'classe'): Habilidade {
  return {
    id: novoId(),
    nome: '',
    origem,
    resumo: '',
    descricao: '',
    usosMax: null,
    usosRegra: '',
    usosGastos: 0,
    recarga: '',
    icone: '',
    cor: '',
    catalogo: '',
  };
}

export function magiaVazia(nivel = 1): Magia {
  return {
    id: novoId(),
    nome: '',
    nivel,
    escola: '',
    tempo: '',
    alcance: '',
    componentes: '',
    duracao: '',
    concentracao: false,
    ritual: false,
    resumo: '',
    descricao: '',
    preparada: true,
    efeito: '',
    resistencia: '',
    metade: false,
    dano: '',
    tipoDano: '',
    danoPorNivel: '',
    somarMod: false,
    catalogo: '',
    cor: '',
    icone: '',
  };
}

export function itemVazio(): Item {
  return {
    id: novoId(),
    nome: '',
    quantidade: 1,
    peso: null,
    categoria: 'aventura',
    equipado: false,
    nota: '',
    icone: '',
  };
}

function espacosVazios(): EspacoMagia[] {
  return Array.from({ length: 9 }, () => ({ total: null, usados: 0 }));
}

export function personagemVazio(): Personagem {
  const agora = Date.now();
  const atributos = {} as Personagem['atributos'];
  const salvaguardas = {} as Personagem['salvaguardas'];
  for (const a of ATRIBUTOS) {
    atributos[a.id] = 10;
    salvaguardas[a.id] = { proficiente: false, ajuste: 0 };
  }
  const pericias = {} as Personagem['pericias'];
  for (const p of PERICIAS) {
    pericias[p.id] = { nivel: 0, ajuste: 0 };
  }
  return {
    versao: 2,
    id: novoId(),
    criadoEm: agora,
    atualizadoEm: agora,
    nome: '',
    classe: '',
    nivel: 1,
    antecedente: '',
    jogador: '',
    raca: '',
    tendencia: '',
    xp: '',
    atributos,
    salvaguardas,
    pericias,
    meiaProficiencia: false,
    inspiracao: false,
    corRolagens: '',
    ajusteProficiencia: 0,
    ajusteIniciativa: 0,
    ajustePassiva: 0,
    ca: null,
    armadura: '',
    escudo: false,
    caEfeitos: 0,
    deslocamento: '',
    pvMax: null,
    pvAtual: null,
    pvTemp: null,
    dadosVidaTotal: '',
    dadosVidaAtual: '',
    morte: { sucessos: 0, fracassos: 0 },
    ordemDoTurno: [],
    turno: {
      acao: false,
      bonus: false,
      reacao: false,
      livre: false,
      movimento: 0,
      disparada: false,
      escolhas: [],
    },
    tracos: '',
    ideais: '',
    ligacoes: '',
    defeitos: '',
    ataques: [ataqueVazio(), ataqueVazio(), ataqueVazio()],
    ataquesNotas: '',
    idiomas: '',
    equipamento: '',
    itens: [],
    moedas: { pc: null, pp: null, pe: null, po: null, pl: null },
    habilidades: [],
    detalhes: {
      idade: '',
      altura: '',
      peso: '',
      olhos: '',
      pele: '',
      cabelos: '',
      aparenciaImagem: '',
      aparencia: '',
      aliados: '',
      simboloNome: '',
      simboloImagem: '',
      historia: '',
      outrasCaracteristicas: '',
      tesouro: '',
    },
    magias: {
      classe: '',
      habilidade: '',
      ajusteCd: 0,
      ajusteAtaque: 0,
      espacos: espacosVazios(),
      conhecidas: [],
      concentrando: '',
      preparadasMax: null,
      preparadasRegra: '',
    },
  };
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Copia de `valor` só o que tem o mesmo formato do `padrao`; o resto fica com o padrão.
 * Campos com padrão `null` são números opcionais. Listas são tratadas por quem chama.
 */
function mesclar<T>(padrao: T, valor: unknown): T {
  if (padrao === null) {
    return (typeof valor === 'number' && Number.isFinite(valor) ? valor : null) as T;
  }
  if (Array.isArray(padrao)) {
    return (Array.isArray(valor) ? valor : padrao) as T;
  }
  if (ehObjeto(padrao)) {
    const origem = ehObjeto(valor) ? valor : {};
    const resultado: Record<string, unknown> = {};
    for (const chave of Object.keys(padrao)) {
      resultado[chave] = mesclar(padrao[chave], origem[chave]);
    }
    return resultado as T;
  }
  if (typeof padrao === 'number') {
    return (typeof valor === 'number' && Number.isFinite(valor) ? valor : padrao) as T;
  }
  return (typeof valor === typeof padrao ? valor : padrao) as T;
}

/** Mescla preservando o id do item salvo. */
function mesclarComId<T extends { id: string }>(padrao: T, valor: unknown): T {
  const item = mesclar(padrao, valor);
  const id = ehObjeto(valor) ? valor['id'] : undefined;
  if (typeof id === 'string' && id) item.id = id;
  return item;
}

function texto(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/**
 * Versão 1 → 2: as linhas de "Características e habilidades" viram habilidades, história e aparência
 * viram HTML e as linhas fixas de magia viram magias conhecidas, com os espaços por nível.
 */
function migrarDaVersao1(dado: Record<string, unknown>): Record<string, unknown> {
  const r: Record<string, unknown> = { ...dado, versao: 2 };

  if (!Array.isArray(dado['habilidades'])) {
    r['habilidades'] = texto(dado['caracteristicas'])
      .split(/\r?\n/)
      .map((linha) => linha.trim())
      .filter(Boolean)
      .map((nome) => ({ ...habilidadeVazia('outra'), nome }));
  }

  if (ehObjeto(dado['detalhes'])) {
    const d = { ...dado['detalhes'] };
    d['historia'] = textoParaHtml(texto(d['historia']));
    d['aparencia'] = textoParaHtml(texto(d['aparencia']));
    r['detalhes'] = d;
  }

  const magias = dado['magias'];
  if (ehObjeto(magias) && !Array.isArray(magias['conhecidas'])) {
    const conhecidas: Magia[] = [];
    const truques = Array.isArray(magias['truques']) ? magias['truques'] : [];
    for (const nome of truques) {
      if (texto(nome).trim()) conhecidas.push({ ...magiaVazia(0), nome: texto(nome).trim() });
    }
    const niveis = Array.isArray(magias['niveis']) ? magias['niveis'] : [];
    const espacos = espacosVazios();
    niveis.slice(0, 9).forEach((nivel, i) => {
      if (!ehObjeto(nivel)) return;
      espacos[i] = mesclar({ total: null, usados: 0 } as EspacoMagia, nivel);
      const linhas = Array.isArray(nivel['magias']) ? nivel['magias'] : [];
      for (const linha of linhas) {
        if (!ehObjeto(linha) || !texto(linha['nome']).trim()) continue;
        conhecidas.push({
          ...magiaVazia(i + 1),
          nome: texto(linha['nome']).trim(),
          preparada: linha['preparada'] === true,
        });
      }
    });
    r['magias'] = { ...magias, espacos, conhecidas };
  }
  return r;
}

/** Converte qualquer dado salvo ou importado numa ficha completa, sem perder o que já existia. */
export function normalizarPersonagem(dado: unknown): Personagem {
  const origem = ehObjeto(dado) ? (dado['versao'] === 2 ? dado : migrarDaVersao1(dado)) : {};
  const padrao = personagemVazio();
  const p = mesclar(padrao, origem);
  p.id = texto(origem['id']) || padrao.id;

  for (const pericia of PERICIAS) {
    const nivel = p.pericias[pericia.id].nivel;
    if (nivel !== 0 && nivel !== 1 && nivel !== 2) p.pericias[pericia.id].nivel = 0;
  }

  p.ataques = p.ataques.map((a) => mesclarComId(ataqueVazio(), a));

  p.habilidades = p.habilidades.map((h) => {
    const habilidade = mesclarComId(habilidadeVazia(), h);
    if (!['raca', 'classe', 'talento', 'outra'].includes(habilidade.origem))
      habilidade.origem = 'outra';
    if (!['', 'curto', 'longo'].includes(habilidade.recarga)) habilidade.recarga = '';
    return habilidade;
  });

  p.magias.conhecidas = p.magias.conhecidas.map((m) => {
    const magia = mesclarComId(magiaVazia(), m);
    magia.nivel = Math.min(9, Math.max(0, Math.floor(magia.nivel)));
    if (!['', 'ataque', 'resistencia', 'dano', 'cura'].includes(magia.efeito)) magia.efeito = '';
    return magia;
  });
  if (!p.magias.conhecidas.some((m) => m.id === p.magias.concentrando)) p.magias.concentrando = '';

  p.itens = p.itens.map((i) => {
    const item = mesclarComId(itemVazio(), i);
    if (
      !['arma', 'armadura', 'consumivel', 'aventura', 'tesouro', 'outro'].includes(item.categoria)
    )
      item.categoria = 'outro';
    item.quantidade = Math.max(0, Math.floor(Number(item.quantidade) || 0));
    return item;
  });

  const espacos = espacosVazios();
  for (let i = 0; i < 9; i++) espacos[i] = mesclar(espacos[i], p.magias.espacos[i]);
  p.magias.espacos = espacos;

  return p;
}
