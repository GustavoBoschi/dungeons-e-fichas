import { describe, expect, it } from 'vitest';
import { normalizarPersonagem, personagemVazio } from './personagem';

describe('normalizarPersonagem', () => {
  it('completa dados vazios com uma ficha nova', () => {
    const p = normalizarPersonagem(null);
    expect(p.versao).toBe(2);
    expect(p.atributos.for).toBe(10);
    expect(p.ataques).toHaveLength(3);
    expect(p.magias.espacos).toHaveLength(9);
    expect(p.habilidades).toEqual([]);
  });

  it('mantém o que foi salvo e descarta o que tem formato errado', () => {
    const p = normalizarPersonagem({
      versao: 2,
      id: 'abc',
      nome: 'Vutha',
      nivel: 2,
      atributos: { for: 18, des: 'catorze' },
      pericias: { atletismo: { nivel: 1, ajuste: 0 }, furtividade: { nivel: 7 } },
      campoDesconhecido: true,
    });
    expect(p.id).toBe('abc');
    expect(p.nome).toBe('Vutha');
    expect(p.atributos.for).toBe(18);
    expect(p.atributos.des).toBe(10);
    expect(p.pericias.atletismo.nivel).toBe(1);
    expect(p.pericias.furtividade.nivel).toBe(0);
    expect('campoDesconhecido' in p).toBe(false);
  });

  it('aceita null em números opcionais', () => {
    const p = normalizarPersonagem({ versao: 2, pvMax: 35, pvAtual: null, ca: 'quinze' });
    expect(p.pvMax).toBe(35);
    expect(p.pvAtual).toBeNull();
    expect(p.ca).toBeNull();
  });

  it('completa habilidades e magias com campos faltando ou inválidos', () => {
    const p = normalizarPersonagem({
      versao: 2,
      habilidades: [{ id: 'h1', nome: 'Fúria', origem: 'deus', recarga: 'semanal', usosMax: 3 }],
      magias: { conhecidas: [{ id: 'm1', nome: 'Escudo', nivel: 14.5 }], espacos: [{ total: 2, usados: 1 }] },
    });
    expect(p.habilidades[0]).toMatchObject({ id: 'h1', nome: 'Fúria', origem: 'outra', recarga: '', usosMax: 3, usosGastos: 0 });
    expect(p.magias.conhecidas[0]).toMatchObject({ id: 'm1', nome: 'Escudo', nivel: 9, preparada: true });
    expect(p.magias.espacos[0]).toEqual({ total: 2, usados: 1 });
    expect(p.magias.espacos).toHaveLength(9);
  });

  it('não altera uma ficha completa', () => {
    const original = personagemVazio();
    original.nome = 'Teste';
    expect(normalizarPersonagem(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
});

describe('migração da versão 1', () => {
  const antiga = {
    versao: 1,
    id: 'v1',
    nome: 'Vutha',
    caracteristicas: 'Fúria - 3/3\n\n  Ataque Descuidado  \n',
    detalhes: { historia: 'Linha 1\nLinha <2>', aparencia: '' },
    magias: {
      habilidade: 'car',
      truques: ['Luz', '', 'Mãos Mágicas'],
      niveis: [{ total: 3, usados: 1, magias: [{ nome: 'Escudo', preparada: true }, { nome: '', preparada: false }] }, { total: 2, usados: 0, magias: [{ nome: 'Invisibilidade', preparada: false }] }],
    },
  };

  it('transforma as linhas de características em habilidades', () => {
    const p = normalizarPersonagem(antiga);
    expect(p.versao).toBe(2);
    expect(p.habilidades.map((h) => [h.nome, h.origem])).toEqual([
      ['Fúria - 3/3', 'outra'],
      ['Ataque Descuidado', 'outra'],
    ]);
  });

  it('converte história em HTML seguro', () => {
    expect(normalizarPersonagem(antiga).detalhes.historia).toBe('Linha 1<br>Linha &lt;2&gt;');
  });

  it('leva as magias escritas para as conhecidas e mantém os espaços', () => {
    const p = normalizarPersonagem(antiga);
    expect(p.magias.habilidade).toBe('car');
    expect(p.magias.conhecidas.map((m) => [m.nome, m.nivel, m.preparada])).toEqual([
      ['Luz', 0, true],
      ['Mãos Mágicas', 0, true],
      ['Escudo', 1, true],
      ['Invisibilidade', 2, false],
    ]);
    expect(p.magias.espacos.slice(0, 2)).toEqual([
      { total: 3, usados: 1 },
      { total: 2, usados: 0 },
    ]);
  });

  it('ficha sem versão também é migrada', () => {
    expect(normalizarPersonagem({ caracteristicas: 'Visão no Escuro' }).habilidades[0].nome).toBe('Visão no Escuro');
  });
});
