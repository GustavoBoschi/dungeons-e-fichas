import { describe, expect, it } from 'vitest';
import { acaoVazia, inimigoVazio, normalizarInimigo } from '../modelos/inimigo';
import {
  bonusDoNd,
  duplicarInimigo,
  mudarVida,
  sentidosDoInimigo,
  valorDoNd,
  xpDoNd,
} from './inimigos';

describe('fichas de inimigo', () => {
  it('lê o ND como no livro', () => {
    expect(valorDoNd('1/4')).toBe(0.25);
    expect(valorDoNd('12')).toBe(12);
    expect(valorDoNd('meio')).toBeNull();
    expect(valorDoNd('31')).toBeNull();
  });

  it('bônus de proficiência e XP pela tabela do ND', () => {
    expect(bonusDoNd('1/8')).toBe(2);
    expect(bonusDoNd('4')).toBe(2);
    expect(bonusDoNd('5')).toBe(3);
    expect(bonusDoNd('9')).toBe(4);
    expect(bonusDoNd('17')).toBe(6);
    expect(bonusDoNd('30')).toBe(9);
    expect(xpDoNd('1/4')).toBe(50);
    expect(xpDoNd('10')).toBe(5900);
    expect(xpDoNd('?')).toBeNull();
  });

  it('duplicar numera, enche a vida e troca os ids', () => {
    const goblin = { ...inimigoVazio('Goblin'), pvMax: 7, pvAtual: 2, acoes: [acaoVazia()] };
    const copia = duplicarInimigo(goblin, ['Goblin', 'Goblin 2']);
    expect(copia.nome).toBe('Goblin 3');
    expect(copia.pvAtual).toBe(7);
    expect(copia.id).not.toBe(goblin.id);
    expect(copia.acoes[0].id).not.toBe(goblin.acoes[0].id);
    expect(duplicarInimigo({ ...goblin, nome: 'Goblin 3' }, ['Goblin 3']).nome).toBe('Goblin 2');
  });

  it('dano e cura ficam entre 0 e o máximo', () => {
    expect(mudarVida({ pvAtual: 5, pvMax: 7 }, 9)).toBe(0);
    expect(mudarVida({ pvAtual: 5, pvMax: 7 }, -9)).toBe(7);
    expect(mudarVida({ pvAtual: null, pvMax: 7 }, 3)).toBe(4);
  });

  it('normalizar completa o que falta e não confia nos tipos de fora', () => {
    const i = normalizarInimigo({
      nome: 'Ogro',
      ca: '11',
      atributos: { for: 19, des: 'alta' },
      acoes: [{ nome: 'Clava grande', tipo: 'nave', acerto: 6, dano: '2d8+4' }],
      imagem: 'javascript:alert(1)',
    });
    expect(i.nome).toBe('Ogro');
    expect(i.ca).toBeNull();
    expect(i.atributos.for).toBe(19);
    expect(i.atributos.des).toBe(10);
    expect(i.acoes[0].tipo).toBe('acao');
    expect(i.acoes[0].acerto).toBe(6);
    expect(i.imagem).toBe('');
  });

  it('separa a percepção passiva do resto dos sentidos', () => {
    expect(sentidosDoInimigo('visão no escuro 18 m, Percepção passiva 9')).toEqual({
      passiva: 9,
      resto: 'visão no escuro 18 m',
    });
    expect(sentidosDoInimigo('Percepção passiva 12')).toEqual({ passiva: 12, resto: '' });
    expect(
      sentidosDoInimigo('percepção às cegas 3 m, Percepção passiva 21, visão no escuro 36 m'),
    ).toEqual({ passiva: 21, resto: 'percepção às cegas 3 m, visão no escuro 36 m' });
    expect(sentidosDoInimigo('percepcao passiva: 14')).toEqual({ passiva: 14, resto: '' });
    expect(sentidosDoInimigo(' visão no escuro 18 m ')).toEqual({
      passiva: null,
      resto: 'visão no escuro 18 m',
    });
  });
});
