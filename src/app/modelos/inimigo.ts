import { Atributo } from '../regras/atributos';
import { novoId } from './personagem';

/** Onde a ação fica no bloco de estatísticas. */
export type TipoDeAcao = 'traco' | 'acao' | 'bonus' | 'reacao' | 'lendaria';

export const TIPOS_DE_ACAO: readonly { id: TipoDeAcao; nome: string }[] = [
  { id: 'traco', nome: 'Traços' },
  { id: 'acao', nome: 'Ações' },
  { id: 'bonus', nome: 'Ações bônus' },
  { id: 'reacao', nome: 'Reações' },
  { id: 'lendaria', nome: 'Ações lendárias' },
];

/** Uma linha do bloco: um traço ou uma ação, com acerto e dano para rolar quando houver. */
export interface AcaoDoInimigo {
  id: string;
  tipo: TipoDeAcao;
  nome: string;
  texto: string;
  /** Bônus de acerto (rola d20 + isto); null = não é ataque. */
  acerto: number | null;
  /** Dados do dano (ex.: `1d6+2`); vazio = sem dano. */
  dano: string;
  tipoDano: string;
}

/**
 * A ficha de um inimigo: o bloco de estatísticas que o mestre escreve (ou um dia tira do bestiário). Fica na mesa,
 * em `mesas/{id}/inimigos`, e só o mestre a vê.
 */
export interface Inimigo {
  versao: 1;
  id: string;
  criadoEm: number;
  atualizadoEm: number;
  nome: string;
  /** "Humanoide pequeno (goblinoide), neutro e mau". */
  descricao: string;
  /** A imagem enviada (`data:`), como o retrato da ficha; '' = a inicial. */
  imagem: string;
  ca: number | null;
  /** "armadura de couro, escudo". */
  caNota: string;
  pvMax: number | null;
  pvAtual: number | null;
  dadosDeVida: string;
  deslocamento: string;
  atributos: Record<Atributo, number | null>;
  /** Nível de desafio como no livro: "0", "1/8", "1/4", "1/2", "1"... "30". */
  nd: string;
  salvaguardas: string;
  pericias: string;
  vulnerabilidades: string;
  resistencias: string;
  imunidades: string;
  sentidos: string;
  idiomas: string;
  acoes: AcaoDoInimigo[];
  notas: string;
  /** A pasta em que o mestre o guardou ("Cripta", "Chefes"); '' = sem pasta. */
  pasta: string;
  /** As condições em que está no combate ("Caído", "Envenenado"), como o mestre marcou. */
  condicoes: string[];
}

export function acaoVazia(tipo: TipoDeAcao = 'acao'): AcaoDoInimigo {
  return { id: novoId(), tipo, nome: '', texto: '', acerto: null, dano: '', tipoDano: '' };
}

export function inimigoVazio(nome = ''): Inimigo {
  const agora = Date.now();
  return {
    versao: 1,
    id: novoId(),
    criadoEm: agora,
    atualizadoEm: agora,
    nome,
    descricao: '',
    imagem: '',
    ca: null,
    caNota: '',
    pvMax: null,
    pvAtual: null,
    dadosDeVida: '',
    deslocamento: '9 m',
    atributos: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
    nd: '1',
    salvaguardas: '',
    pericias: '',
    vulnerabilidades: '',
    resistencias: '',
    imunidades: '',
    sentidos: '',
    idiomas: '',
    acoes: [],
    notas: '',
    pasta: '',
    condicoes: [],
  };
}

const texto = (v: unknown, maximo = 4000) => (typeof v === 'string' ? v.slice(0, maximo) : '');
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** O nome de uma pasta como fica guardado: sem espaços sobrando, até 40 letras; outra coisa vira '' (sem pasta). */
export function nomeDePasta(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
}

/** Completa um inimigo gravado (ou antigo) com o molde, campo a campo, sem confiar nos tipos de fora. */
export function normalizarInimigo(dado: unknown): Inimigo {
  const vazio = inimigoVazio();
  if (!dado || typeof dado !== 'object') return vazio;
  const d = dado as Record<string, unknown>;
  const atributos = { ...vazio.atributos };
  const a = (d['atributos'] ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(atributos) as Atributo[]) {
    if (a[k] === null) atributos[k] = null;
    else if (numero(a[k]) !== null) atributos[k] = numero(a[k]);
  }
  const tipos = new Set(TIPOS_DE_ACAO.map((t) => t.id));
  const acoes = Array.isArray(d['acoes'])
    ? d['acoes'].map((x): AcaoDoInimigo => {
        const o = (x ?? {}) as Record<string, unknown>;
        return {
          id: texto(o['id'], 64) || novoId(),
          tipo: tipos.has(o['tipo'] as TipoDeAcao) ? (o['tipo'] as TipoDeAcao) : 'acao',
          nome: texto(o['nome'], 120),
          texto: texto(o['texto']),
          acerto: numero(o['acerto']),
          dano: texto(o['dano'], 60),
          tipoDano: texto(o['tipoDano'], 40),
        };
      })
    : [];
  return {
    ...vazio,
    id: texto(d['id'], 64) || vazio.id,
    criadoEm: numero(d['criadoEm']) ?? vazio.criadoEm,
    atualizadoEm: numero(d['atualizadoEm']) ?? vazio.atualizadoEm,
    nome: texto(d['nome'], 120),
    descricao: texto(d['descricao'], 200),
    imagem:
      typeof d['imagem'] === 'string' && d['imagem'].startsWith('data:image/') ? d['imagem'] : '',
    ca: numero(d['ca']),
    caNota: texto(d['caNota'], 120),
    pvMax: numero(d['pvMax']),
    pvAtual: numero(d['pvAtual']),
    dadosDeVida: texto(d['dadosDeVida'], 40),
    deslocamento: texto(d['deslocamento'], 120),
    atributos,
    nd: texto(d['nd'], 6) || vazio.nd,
    salvaguardas: texto(d['salvaguardas'], 200),
    pericias: texto(d['pericias'], 200),
    vulnerabilidades: texto(d['vulnerabilidades'], 200),
    resistencias: texto(d['resistencias'], 200),
    imunidades: texto(d['imunidades'], 200),
    sentidos: texto(d['sentidos'], 200),
    idiomas: texto(d['idiomas'], 200),
    acoes,
    notas: texto(d['notas']),
    pasta: nomeDePasta(d['pasta']),
    condicoes: Array.isArray(d['condicoes'])
      ? [...new Set(d['condicoes'].map((c) => texto(c, 40).trim()).filter(Boolean))].slice(0, 12)
      : [],
  };
}
