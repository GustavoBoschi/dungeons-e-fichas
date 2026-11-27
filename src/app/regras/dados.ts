/** Devolve um inteiro de 1 a `faces`. */
export type Sorteio = (faces: number) => number;

/** Sorteio sem viés: descarta os valores que não cabem num múltiplo exato de `faces`. */
export const sorteioSeguro: Sorteio = (faces) => {
  const limite = Math.floor(0x100000000 / faces) * faces;
  const buffer = new Uint32Array(1);
  let valor: number;
  do {
    crypto.getRandomValues(buffer);
    valor = buffer[0];
  } while (valor >= limite);
  return (valor % faces) + 1;
};

export interface TermoDados {
  sinal: 1 | -1;
  quantidade: number;
  faces: number;
}

export interface TermoFixo {
  sinal: 1 | -1;
  valor: number;
}

export type Termo = TermoDados | TermoFixo;

/** Faces do primeiro dado da expressão (`2d6+1d4` → 6), ou null se não houver dado. Escolhe o ícone do dano. */
export function dadoPrincipal(expressao: string): number | null {
  const termos = interpretar(expressao);
  const dado = termos?.find((t): t is TermoDados => 'faces' in t);
  return dado?.faces ?? null;
}

/** Um grupo de dados iguais do dano: `2d6` é { quantidade: 2, faces: 6 }. */
export interface GrupoDeDados {
  quantidade: number;
  faces: number;
}

/**
 * Separa a expressão de dano em grupos de dados e um bônus fixo (`2d6+1d4+2` → [2d6, 1d4] e 2), para o seletor
 * de dados da ficha. Dados subtraídos (raros) são descartados; texto inválido vira nenhum dado.
 */
export function separarDano(expressao: string): { grupos: GrupoDeDados[]; fixo: number } {
  const termos = interpretar(expressao) ?? [];
  const grupos: GrupoDeDados[] = [];
  let fixo = 0;
  for (const t of termos) {
    if ('faces' in t) {
      if (t.sinal === 1) grupos.push({ quantidade: t.quantidade, faces: t.faces });
    } else {
      fixo += t.sinal * t.valor;
    }
  }
  return { grupos, fixo };
}

/** O caminho de volta: `[2d6, 1d4]` e 2 → `2d6+1d4+2`. Sem dados, a expressão é vazia. */
export function montarDano(grupos: readonly GrupoDeDados[], fixo = 0): string {
  if (grupos.length === 0) return '';
  const dados = grupos.map((g) => `${g.quantidade}d${g.faces}`).join('+');
  return fixo === 0 ? dados : `${dados}${fixo > 0 ? '+' : '-'}${Math.abs(fixo)}`;
}

const MAX_TERMOS = 20;
const MAX_DADOS = 100;
const MAX_FACES = 1000;

/** Lê expressões como `1d10+4`, `2d6 + 1d4 - 1` ou `d20`. Devolve null se não for válida. */
export function interpretar(expressao: string): Termo[] | null {
  // Espaço só é aceito em volta dos sinais: "2d6 3" não pode virar "2d63".
  if (/[\dd]\s+[\dd]/i.test(expressao)) return null;
  const texto = expressao.toLowerCase().replace(/−/g, '-').replace(/\s+/g, '');
  if (!texto) return null;
  const padrao = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/gy;
  const termos: Termo[] = [];
  let posicao = 0;
  while (posicao < texto.length) {
    padrao.lastIndex = posicao;
    const m = padrao.exec(texto);
    if (!m) return null;
    const temSinal = m[1] || m[4];
    if (termos.length > 0 && !temSinal) return null;
    if (m[3] !== undefined) {
      const quantidade = m[2] === '' ? 1 : Number(m[2]);
      const faces = Number(m[3]);
      if (quantidade < 1 || quantidade > MAX_DADOS || faces < 1 || faces > MAX_FACES) return null;
      termos.push({ sinal: m[1] === '-' ? -1 : 1, quantidade, faces });
    } else {
      termos.push({ sinal: m[4] === '-' ? -1 : 1, valor: Number(m[5]) });
    }
    if (termos.length > MAX_TERMOS) return null;
    posicao = padrao.lastIndex;
  }
  return termos;
}

export interface ParteRolada {
  /** Como a parte aparece no histórico, com sinal: `1d10`, `+4`, `-1d4`. */
  texto: string;
  /** Resultados de cada dado; vazio para números fixos. */
  resultados: number[];
  valor: number;
}

export interface ResultadoExpressao {
  expressao: string;
  partes: ParteRolada[];
  total: number;
}

/** Rola uma expressão. `dobrarDados` dobra a quantidade de dados (acerto crítico). */
export function rolarExpressao(
  expressao: string,
  opcoes: { dobrarDados?: boolean; sorteio?: Sorteio } = {},
): ResultadoExpressao | null {
  const termos = interpretar(expressao);
  if (!termos) return null;
  const sorteio = opcoes.sorteio ?? sorteioSeguro;
  const partes: ParteRolada[] = termos.map((termo, i) => {
    const prefixo = termo.sinal === -1 ? '-' : i === 0 ? '' : '+';
    if ('faces' in termo) {
      const quantidade = opcoes.dobrarDados ? termo.quantidade * 2 : termo.quantidade;
      const resultados = Array.from({ length: quantidade }, () => sorteio(termo.faces));
      const soma = resultados.reduce((a, b) => a + b, 0);
      return {
        texto: `${prefixo}${quantidade}d${termo.faces}`,
        resultados,
        valor: soma * termo.sinal,
      };
    }
    return { texto: `${prefixo}${termo.valor}`, resultados: [], valor: termo.valor * termo.sinal };
  });
  return {
    expressao: partes.map((p) => p.texto).join(''),
    partes,
    total: partes.reduce((a, p) => a + p.valor, 0),
  };
}

export type ModoD20 = 'normal' | 'vantagem' | 'desvantagem';

export interface ResultadoD20 {
  modo: ModoD20;
  /** Um dado no modo normal, dois com vantagem ou desvantagem. */
  dados: number[];
  natural: number;
  bonus: number;
  total: number;
}

export function rolarD20(
  bonus: number,
  modo: ModoD20 = 'normal',
  sorteio: Sorteio = sorteioSeguro,
): ResultadoD20 {
  const dados = modo === 'normal' ? [sorteio(20)] : [sorteio(20), sorteio(20)];
  const natural =
    modo === 'vantagem'
      ? Math.max(...dados)
      : modo === 'desvantagem'
        ? Math.min(...dados)
        : dados[0];
  return { modo, dados, natural, bonus, total: natural + bonus };
}
