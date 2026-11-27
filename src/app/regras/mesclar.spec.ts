import { describe, expect, it } from 'vitest';
import { mesclarEdicoes } from './mesclar';

describe('mesclarEdicoes', () => {
  const base = { nome: 'Vutha', pvAtual: 30, atributos: { for: 16, des: 12 } };

  it('mantém o que mudou aqui e traz o que mudou lá', () => {
    const local = { ...base, nome: 'Vutha, a Rubra' };
    const remota = { ...base, pvAtual: 12 };
    expect(mesclarEdicoes(base, local, remota)).toEqual({
      nome: 'Vutha, a Rubra',
      pvAtual: 12,
      atributos: base.atributos,
    });
  });

  it('compara objetos pelo conteúdo, não pela referência', () => {
    const local = { ...base, atributos: { for: 16, des: 12 } };
    const remota = { ...base, atributos: { for: 18, des: 12 } };
    expect(mesclarEdicoes(base, local, remota).atributos).toEqual({ for: 18, des: 12 });
  });

  it('no mesmo campo, a edição local fica (e vai sobrescrever a de fora ao gravar)', () => {
    const local = { ...base, pvAtual: 20 };
    const remota = { ...base, pvAtual: 5 };
    expect(mesclarEdicoes(base, local, remota).pvAtual).toBe(20);
  });
});
