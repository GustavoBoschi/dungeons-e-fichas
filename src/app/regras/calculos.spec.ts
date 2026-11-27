import { describe, expect, it } from 'vitest';
import { personagemVazio } from '../modelos/personagem';
import {
  ataqueDeMagia,
  bonusDeAtaque,
  bonusProficiencia,
  cdDeMagia,
  expressaoDeDano,
  formatarBonus,
  iniciativa,
  modificador,
  percepcaoPassiva,
  pericia,
  proficienciaPorNivel,
  salvaguarda,
  testeDeAtributo,
} from './calculos';

function bárbaroDeExemplo() {
  const p = personagemVazio();
  p.nivel = 2;
  p.atributos = { for: 18, des: 14, con: 16, int: 4, sab: 11, car: 12 };
  p.salvaguardas.for.proficiente = true;
  p.salvaguardas.con.proficiente = true;
  p.pericias.atletismo.nivel = 1;
  p.pericias.intimidacao.nivel = 1;
  p.pericias.natureza.nivel = 1;
  p.pericias.percepcao.nivel = 1;
  p.pericias.sobrevivencia.nivel = 1;
  return p;
}

describe('modificador', () => {
  it('segue a tabela do livro', () => {
    expect(modificador(1)).toBe(-5);
    expect(modificador(4)).toBe(-3);
    expect(modificador(10)).toBe(0);
    expect(modificador(11)).toBe(0);
    expect(modificador(18)).toBe(4);
    expect(modificador(30)).toBe(10);
  });

  it('trata campo vazio como 0 (modificador -5)', () => {
    expect(modificador(null)).toBe(-5);
  });
});

describe('proficiência', () => {
  it('sobe a cada 4 níveis', () => {
    expect([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(proficienciaPorNivel)).toEqual([
      2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    ]);
  });

  it('limita o nível entre 1 e 20', () => {
    expect(proficienciaPorNivel(0)).toBe(2);
    expect(proficienciaPorNivel(null)).toBe(2);
    expect(proficienciaPorNivel(25)).toBe(6);
  });

  it('soma o ajuste manual', () => {
    const p = personagemVazio();
    p.nivel = 5;
    p.ajusteProficiencia = 1;
    expect(bonusProficiencia(p)).toBe(4);
  });
});

describe('ficha de exemplo (bárbaro nível 2)', () => {
  const p = bárbaroDeExemplo();

  it('calcula os testes de resistência', () => {
    expect(salvaguarda(p, 'for')).toBe(6);
    expect(salvaguarda(p, 'con')).toBe(5);
    expect(salvaguarda(p, 'int')).toBe(-3);
  });

  it('calcula as perícias', () => {
    expect(pericia(p, 'atletismo')).toBe(6);
    expect(pericia(p, 'acrobacia')).toBe(2);
    expect(pericia(p, 'natureza')).toBe(-1);
    expect(pericia(p, 'intimidacao')).toBe(3);
    expect(pericia(p, 'percepcao')).toBe(2);
  });

  it('calcula passiva e iniciativa', () => {
    expect(percepcaoPassiva(p)).toBe(12);
    expect(iniciativa(p)).toBe(2);
  });
});

describe('especialista, meia proficiência e ajustes', () => {
  it('especialista dobra o bônus', () => {
    const p = bárbaroDeExemplo();
    p.pericias.furtividade.nivel = 2;
    expect(pericia(p, 'furtividade')).toBe(2 + 4);
  });

  it('meia proficiência vale só onde não há proficiência, arredondando para baixo', () => {
    const p = bárbaroDeExemplo();
    p.nivel = 5;
    p.meiaProficiencia = true;
    expect(pericia(p, 'acrobacia')).toBe(2 + 1);
    expect(pericia(p, 'atletismo')).toBe(4 + 3);
    expect(testeDeAtributo(p, 'des')).toBe(3);
    expect(iniciativa(p)).toBe(3);
  });

  it('ajustes manuais somam em cada valor', () => {
    const p = bárbaroDeExemplo();
    p.pericias.prestidigitacao.ajuste = 2;
    p.salvaguardas.sab.ajuste = 1;
    p.ajusteIniciativa = 5;
    p.ajustePassiva = 5;
    expect(pericia(p, 'prestidigitacao')).toBe(4);
    expect(salvaguarda(p, 'sab')).toBe(1);
    expect(iniciativa(p)).toBe(7);
    expect(percepcaoPassiva(p)).toBe(17);
  });
});

describe('ataques', () => {
  it('soma atributo, proficiência e ajuste no acerto', () => {
    const p = bárbaroDeExemplo();
    const ataque = {
      ...p.ataques[0],
      nome: 'Alabarda',
      atributo: 'for' as const,
      dano: '1d10',
      tipo: 'cortante',
    };
    expect(bonusDeAtaque(p, ataque)).toBe(6);
    expect(expressaoDeDano(p, ataque)).toBe('1d10+4');
    expect(bonusDeAtaque(p, { ...ataque, proficiente: false, bonusAjuste: 1 })).toBe(5);
    expect(expressaoDeDano(p, { ...ataque, danoComMod: false })).toBe('1d10');
    expect(expressaoDeDano(p, { ...ataque, atributo: 'int' })).toBe('1d10-3');
    expect(expressaoDeDano(p, { ...ataque, dano: '  ' })).toBe('');
  });
});

describe('magias', () => {
  it('não calcula sem habilidade de conjuração', () => {
    const p = personagemVazio();
    expect(cdDeMagia(p)).toBeNull();
    expect(ataqueDeMagia(p)).toBeNull();
  });

  it('CD = 8 + proficiência + modificador', () => {
    const p = bárbaroDeExemplo();
    p.magias.habilidade = 'car';
    expect(cdDeMagia(p)).toBe(11);
    expect(ataqueDeMagia(p)).toBe(3);
    p.magias.ajusteCd = 1;
    p.magias.ajusteAtaque = 2;
    expect(cdDeMagia(p)).toBe(12);
    expect(ataqueDeMagia(p)).toBe(5);
  });
});

describe('formatarBonus', () => {
  it('põe sinal de mais nos positivos e no zero', () => {
    expect(formatarBonus(3)).toBe('+3');
    expect(formatarBonus(0)).toBe('+0');
    expect(formatarBonus(-2)).toBe('−2');
  });
});

describe('CA', () => {
  it('sem valor escrito, é 10 + Destreza; escrito, vale o escrito', async () => {
    const { caDoPersonagem } = await import('./calculos');
    const p = personagemVazio();
    p.atributos.des = 14;
    expect(caDoPersonagem(p)).toBe(12);
    p.ca = 18;
    expect(caDoPersonagem(p)).toBe(18);
  });
});

describe('CA com armadura, escudo e efeitos', () => {
  it('armadura leve soma toda a Destreza; média, até 2; pesada, nada', async () => {
    const { caDoPersonagem } = await import('./calculos');
    const p = personagemVazio();
    p.atributos.des = 18; // +4
    p.armadura = 'couro-batido';
    expect(caDoPersonagem(p)).toBe(16);
    p.armadura = 'peitoral';
    expect(caDoPersonagem(p)).toBe(16);
    p.armadura = 'placas';
    expect(caDoPersonagem(p)).toBe(18);
  });

  it('escudo soma 2 e os efeitos somam por cima; a CA escrita substitui só a base', async () => {
    const { caDoPersonagem } = await import('./calculos');
    const p = personagemVazio();
    p.atributos.des = 14; // +2
    p.escudo = true;
    p.caEfeitos = 1;
    expect(caDoPersonagem(p)).toBe(10 + 2 + 2 + 1);
    p.ca = 15; // Defesa sem Armadura, por exemplo
    expect(caDoPersonagem(p)).toBe(15 + 2 + 1);
  });
});
