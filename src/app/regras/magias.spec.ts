import { describe, expect, it } from 'vitest';
import { magiaVazia, normalizarPersonagem, personagemVazio } from '../modelos/personagem';
import { descansoLongo } from './descanso';
import { contarPreparadas, danoDaMagia, preparadasMaximas, vezesDoAumento } from './magias';
import { efeitoNoCartao, tipoDaMagia } from './turno';

function mago() {
  const p = personagemVazio();
  p.nivel = 5; // proficiência +3
  p.atributos.int = 18; // +4
  p.magias.habilidade = 'int';
  return p;
}

describe('danoDaMagia', () => {
  const bola = { ...magiaVazia(3), nome: 'Bola de Fogo', dano: '8d6', danoPorNivel: '1d6' };

  it('no nível da magia, só os dados dela', () => {
    expect(danoDaMagia(mago(), bola)).toBe('8d6');
  });

  it('em espaço mais alto, soma os dados a mais ao mesmo dado', () => {
    expect(danoDaMagia(mago(), bola, 5)).toBe('10d6');
  });

  it('dado a mais diferente vira outro grupo, e o bônus fixo também sobe', () => {
    const mg = { ...magiaVazia(1), dano: '3d4+3', danoPorNivel: '1d8+1' };
    expect(danoDaMagia(mago(), mg, 3)).toBe('3d4+2d8+5');
  });

  it('soma o modificador de conjuração quando marcado', () => {
    const cura = { ...magiaVazia(1), efeito: 'cura' as const, dano: '1d8', somarMod: true };
    expect(danoDaMagia(mago(), cura)).toBe('1d8+4');
  });

  it('truques sobem pelos patamares do personagem (5, 11 e 17)', () => {
    const raio = { ...magiaVazia(0), dano: '1d10', danoPorNivel: '1d10' };
    const p = mago();
    p.nivel = 4;
    expect(danoDaMagia(p, raio)).toBe('1d10');
    p.nivel = 5;
    expect(danoDaMagia(p, raio)).toBe('2d10');
    p.nivel = 17;
    expect(vezesDoAumento(p, raio)).toBe(3);
    expect(danoDaMagia(p, raio, 9)).toBe('4d10');
  });

  it('sem dados, vazio', () => {
    expect(danoDaMagia(mago(), magiaVazia(1))).toBe('');
  });
});

describe('preparadas', () => {
  it('conta só as de nível preparadas, sem os truques', () => {
    const lista = [
      { ...magiaVazia(0) },
      { ...magiaVazia(1) },
      { ...magiaVazia(2), preparada: false },
      { ...magiaVazia(3) },
    ];
    expect(contarPreparadas(lista)).toBe(2);
  });

  it('limite escrito, pelas regras e sem limite', () => {
    const p = mago();
    expect(preparadasMaximas(p)).toBeNull();
    p.magias.preparadasMax = 6;
    expect(preparadasMaximas(p)).toBe(6);
    p.magias.preparadasRegra = 'nivel-mod';
    expect(preparadasMaximas(p)).toBe(9);
    p.magias.preparadasRegra = 'meio-nivel-mod';
    expect(preparadasMaximas(p)).toBe(6);
    p.atributos.int = 4; // −3
    p.nivel = 1;
    expect(preparadasMaximas(p)).toBe(1);
  });
});

describe('carta e turno da magia', () => {
  it('o tipo de ação vem do tempo de conjuração; vazio é uma ação; tempo longo, nenhum', () => {
    expect(tipoDaMagia({ ...magiaVazia(1), tempo: '' })).toBe('acao');
    expect(tipoDaMagia({ ...magiaVazia(1), tempo: '1 ação bônus' })).toBe('bonus');
    expect(tipoDaMagia({ ...magiaVazia(1), tempo: '1 reação' })).toBe('reacao');
    expect(tipoDaMagia({ ...magiaVazia(1), tempo: '1 minuto' })).toBeNull();
  });

  it('ataque mostra o acerto; resistência mostra a CD e o atributo; cura não tem tipo', () => {
    const p = mago();
    const raio = { ...magiaVazia(0), efeito: 'ataque' as const, dano: '1d10', tipoDano: 'Fogo' };
    expect(efeitoNoCartao(p, raio)).toMatchObject({ rotulo: 'acerto', valor: '+7', dano: '1d10' });
    const bola = {
      ...magiaVazia(3),
      efeito: 'resistencia' as const,
      resistencia: 'des' as const,
      dano: '8d6',
      danoPorNivel: '1d6',
      tipoDano: 'Fogo',
    };
    expect(efeitoNoCartao(p, bola, 4)).toMatchObject({
      rotulo: 'CD',
      valor: '15 Des',
      dano: '9d6',
      tipo: 'Fogo',
    });
    const cura = { ...magiaVazia(1), efeito: 'cura' as const, dano: '1d8', tipoDano: 'Fogo' };
    expect(efeitoNoCartao(p, cura)).toMatchObject({ rotulo: '', cura: true, tipo: '' });
  });
});

describe('concentração', () => {
  it('a ficha esquece a concentração numa magia que não existe mais', () => {
    const p = mago();
    const voo = { ...magiaVazia(3), nome: 'Voo', concentracao: true };
    p.magias.conhecidas = [voo];
    p.magias.concentrando = voo.id;
    expect(normalizarPersonagem(p).magias.concentrando).toBe(voo.id);
    p.magias.concentrando = 'outra';
    expect(normalizarPersonagem(p).magias.concentrando).toBe('');
  });

  it('o descanso longo encerra a concentração', () => {
    const p = mago();
    p.magias.concentrando = 'x';
    descansoLongo(p);
    expect(p.magias.concentrando).toBe('');
  });

  it('fichas antigas ganham os campos novos sem perder nada', () => {
    const p = normalizarPersonagem({
      versao: 2,
      magias: { conhecidas: [{ id: 'm1', nome: 'Escudo', nivel: 1, efeito: 'estranho' }] },
    });
    expect(p.magias.conhecidas[0]).toMatchObject({ nome: 'Escudo', efeito: '', dano: '' });
    expect(p.magias).toMatchObject({ concentrando: '', preparadasMax: null, preparadasRegra: '' });
  });
});
