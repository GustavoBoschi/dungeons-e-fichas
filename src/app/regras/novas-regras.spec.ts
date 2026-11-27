import { describe, expect, it } from 'vitest';
import { habilidadeVazia, magiaVazia, personagemVazio } from '../modelos/personagem';
import { descansoCurto, descansoLongo } from './descanso';
import { gastarEspaco, livresDe, niveisParaConjurar, ordenarMagias } from './magias';
import { htmlParaTexto, resumir, textoParaHtml } from './texto-rico';
import {
  aplicarCura,
  aplicarDano,
  estadoDaVida,
  porcentagemDaVida,
  porcentagemTemporaria,
  Vida,
} from './vida';

describe('texto rico', () => {
  it('converte texto em HTML escapado com quebras de linha', () => {
    expect(textoParaHtml('a < b & "c"\nd')).toBe('a &lt; b &amp; &quot;c&quot;<br>d');
  });

  it('extrai o texto do HTML', () => {
    expect(
      htmlParaTexto(
        '<b>Fúria</b>:<br>+2 de <font color="#c0392b">dano</font>&nbsp;&amp; mais<div>linha</div>',
      ),
    ).toBe('Fúria: +2 de dano & mais linha');
    expect(htmlParaTexto('<div><br></div>')).toBe('');
  });

  it('resume pela descrição breve ou pelo começo da completa', () => {
    expect(resumir('  Breve  ', '<b>Longa</b>')).toBe('Breve');
    expect(resumir('', '<b>Longa</b> descrição')).toBe('Longa descrição');
    expect(resumir('', 'abcdefghij', 6)).toBe('abcde…');
  });
});

describe('vida', () => {
  const vida = (
    pvAtual: number | null,
    pvMax: number | null,
    pvTemp: number | null = null,
  ): Vida => ({ pvAtual, pvMax, pvTemp });

  it('o dano sai primeiro dos temporários', () => {
    const v = vida(30, 35, 5);
    aplicarDano(v, 8);
    expect(v).toEqual({ pvAtual: 27, pvMax: 35, pvTemp: null });
    const w = vida(30, 35, 10);
    aplicarDano(w, 4);
    expect(w).toEqual({ pvAtual: 30, pvMax: 35, pvTemp: 6 });
  });

  it('o PV não fica negativo e PV atual vazio conta como cheio', () => {
    const v = vida(5, 35);
    aplicarDano(v, 50);
    expect(v.pvAtual).toBe(0);
    const w = vida(null, 20);
    aplicarDano(w, 3);
    expect(w.pvAtual).toBe(17);
  });

  it('a cura não passa do máximo', () => {
    const v = vida(30, 35);
    aplicarCura(v, 10);
    expect(v.pvAtual).toBe(35);
    const semMax = vida(3, null);
    aplicarCura(semMax, 4);
    expect(semMax.pvAtual).toBe(7);
  });

  it('ignora quantidades inválidas', () => {
    const v = vida(10, 20);
    aplicarDano(v, 0);
    aplicarCura(v, -3);
    aplicarDano(v, Number.NaN);
    expect(v.pvAtual).toBe(10);
  });

  it('calcula a barra e o estado', () => {
    expect(porcentagemDaVida(vida(10, 40))).toBe(25);
    expect(porcentagemTemporaria(vida(30, 40, 20))).toBe(25);
    expect(estadoDaVida(vida(null, null))).toBe('vazio');
    expect(estadoDaVida(vida(30, 40))).toBe('cheio');
    expect(estadoDaVida(vida(15, 40))).toBe('ferido');
    expect(estadoDaVida(vida(10, 40))).toBe('critico');
    expect(estadoDaVida(vida(0, 40))).toBe('caido');
  });
});

describe('espaços de magia', () => {
  function espacos() {
    const e = personagemVazio().magias.espacos;
    e[0] = { total: 4, usados: 1 };
    e[1] = { total: 2, usados: 2 };
    e[2] = { total: 1, usados: 0 };
    return e;
  }

  it('conta os espaços livres', () => {
    const e = espacos();
    expect(livresDe(e[0])).toBe(3);
    expect(livresDe(e[1])).toBe(0);
    expect(livresDe({ total: 2, usados: 5 })).toBe(0);
    expect(livresDe({ total: null, usados: 0 })).toBe(0);
  });

  it('lista os níveis possíveis do nível da magia para cima', () => {
    expect(niveisParaConjurar(espacos(), 1)).toEqual([1, 2, 3]);
    expect(niveisParaConjurar(espacos(), 2)).toEqual([2, 3]);
    expect(niveisParaConjurar(espacos(), 4)).toEqual([]);
  });

  it('gasta um espaço só se houver livre', () => {
    const e = espacos();
    expect(gastarEspaco(e, 1)).toBe(true);
    expect(e[0].usados).toBe(2);
    expect(gastarEspaco(e, 2)).toBe(false);
    expect(gastarEspaco(e, 5)).toBe(false);
  });

  it('ordena truques primeiro, depois nível e nome', () => {
    const lista = [
      { ...magiaVazia(2), nome: 'Raio' },
      { ...magiaVazia(0), nome: 'Luz' },
      { ...magiaVazia(1), nome: 'Escudo' },
      { ...magiaVazia(1), nome: 'Bênção' },
    ];
    expect(ordenarMagias(lista).map((m) => m.nome)).toEqual(['Luz', 'Bênção', 'Escudo', 'Raio']);
  });
});

describe('descanso', () => {
  function ficha() {
    const p = personagemVazio();
    p.habilidades = [
      { ...habilidadeVazia(), nome: 'Fúria', usosMax: 3, usosGastos: 2, recarga: 'longo' },
      {
        ...habilidadeVazia(),
        nome: 'Retomar o Fôlego',
        usosMax: 1,
        usosGastos: 1,
        recarga: 'curto',
      },
      { ...habilidadeVazia(), nome: 'Sem recarga', usosMax: 1, usosGastos: 1, recarga: '' },
    ];
    p.magias.espacos[0] = { total: 3, usados: 3 };
    p.pvMax = 35;
    p.pvAtual = 4;
    p.pvTemp = 5;
    p.morte = { sucessos: 1, fracassos: 2 };
    return p;
  }

  it('descanso curto recupera só as habilidades de descanso curto', () => {
    const p = ficha();
    expect(descansoCurto(p)).toEqual(['Retomar o Fôlego']);
    expect(p.habilidades.map((h) => h.usosGastos)).toEqual([2, 0, 1]);
    expect(p.magias.espacos[0].usados).toBe(3);
  });

  it('descanso longo recupera PV, espaços e habilidades com recarga', () => {
    const p = ficha();
    descansoLongo(p);
    expect(p.habilidades.map((h) => h.usosGastos)).toEqual([0, 0, 1]);
    expect(p.magias.espacos[0].usados).toBe(0);
    expect(p.pvAtual).toBe(35);
    expect(p.pvTemp).toBeNull();
    expect(p.morte).toEqual({ sucessos: 0, fracassos: 0 });
  });
});
