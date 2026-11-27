import { describe, expect, it } from 'vitest';
import { habilidadeVazia, magiaVazia, personagemVazio } from '../modelos/personagem';
import { metrosDeDeslocamento, opcoesDoTurno, tiposNoTexto } from './turno';

describe('tiposNoTexto', () => {
  it('separa ação, ação bônus e reação, com ou sem acento', () => {
    expect(tiposNoTexto('1 ação')).toEqual(['acao']);
    expect(tiposNoTexto('1 ação bônus')).toEqual(['bonus']);
    expect(tiposNoTexto('1 acao bonus')).toEqual(['bonus']);
    expect(tiposNoTexto('1 reação, quando for atingido')).toEqual(['reacao']);
    expect(tiposNoTexto('1 minuto')).toEqual([]);
  });

  it('uma habilidade pode valer para mais de um tipo', () => {
    expect(tiposNoTexto('Com uma ação bônus entra em fúria. Pode usar a reação para...')).toEqual([
      'bonus',
      'reacao',
    ]);
  });
});

describe('metrosDeDeslocamento', () => {
  it('lê metros e converte pés', () => {
    expect(metrosDeDeslocamento('9 m')).toBe(9);
    expect(metrosDeDeslocamento('7,5m')).toBe(7.5);
    expect(metrosDeDeslocamento('30 pés')).toBe(9);
    expect(metrosDeDeslocamento('30 ft')).toBe(9);
    expect(metrosDeDeslocamento('9')).toBe(9);
    expect(metrosDeDeslocamento('')).toBeNull();
    expect(metrosDeDeslocamento('rápido')).toBeNull();
  });
});

describe('opcoesDoTurno', () => {
  function ficha() {
    const p = personagemVazio();
    p.ataques = [{ ...p.ataques[0], nome: 'Machado grande', dano: '1d12', tipo: 'cortante' }];
    const raio = { ...magiaVazia(0), nome: 'Raio de fogo', tempo: '1 ação' };
    const escudo = { ...magiaVazia(1), nome: 'Escudo', tempo: '1 reação' };
    const passo = { ...magiaVazia(2), nome: 'Passo nebuloso', tempo: '1 ação bônus' };
    const naoPreparada = { ...magiaVazia(1), nome: 'Sono', tempo: '1 ação', preparada: false };
    p.magias.conhecidas = [raio, escudo, passo, naoPreparada];
    p.magias.espacos[0] = { total: 2, usados: 0 };
    p.magias.espacos[1] = { total: 1, usados: 1 };
    const furia = {
      ...habilidadeVazia('classe'),
      nome: 'Fúria',
      resumo: 'Ação bônus: vantagem em Força.',
      usosMax: 3,
      usosGastos: 3,
    };
    const ataqueExtra = {
      ...habilidadeVazia('classe'),
      nome: 'Ataque extra',
      descricao: '<p>Ataca duas vezes ao usar a ação Atacar.</p>',
    };
    p.habilidades = [furia, ataqueExtra];
    return p;
  }
  const nomes = (lista: { nome: string }[]) => lista.map((o) => o.nome);

  it('ação: ataques da ficha, magias de uma ação preparadas, habilidades e as ações básicas', () => {
    const acao = opcoesDoTurno(ficha(), 'acao');
    expect(nomes(acao)).toContain('Machado grande');
    expect(nomes(acao)).toContain('Raio de fogo');
    expect(nomes(acao)).not.toContain('Sono');
    expect(nomes(acao)).toContain('Ataque extra');
    expect(nomes(acao)).toContain('Esquivar');
    expect(nomes(acao)).not.toContain('Fúria');
    expect(acao.find((o) => o.nome === 'Machado grande')?.ataque?.dano).toContain('1d12');
  });

  it('ação bônus: só o que é de ação bônus; sem usos fica indisponível', () => {
    const bonus = opcoesDoTurno(ficha(), 'bonus');
    expect(nomes(bonus)).toEqual(['Passo nebuloso', 'Fúria', 'Ataque com a outra mão']);
    expect(bonus[1].indisponivel).toBeTruthy();
    // Passo nebuloso é de 2º nível e o espaço de 2º já foi gasto.
    expect(bonus[0].indisponivel).toBeTruthy();
  });

  it('reação: a magia gasta o menor espaço livre a partir do nível dela', () => {
    const reacao = opcoesDoTurno(ficha(), 'reacao');
    const escudo = reacao.find((o) => o.nome === 'Escudo');
    expect(escudo?.nivelDoEspaco).toBe(1);
    expect(nomes(reacao)).toContain('Ataque de oportunidade');
  });

  it('movimento e livre: as regras básicas', () => {
    expect(nomes(opcoesDoTurno(ficha(), 'movimento'))).toContain('Levantar-se');
    expect(nomes(opcoesDoTurno(ficha(), 'livre'))).toContain('Interagir com um objeto');
  });
});

describe('cartões do turno', () => {
  it('toda regra básica tem um ícone desenhado', async () => {
    const { ICONES_DAS_REGRAS } = await import('../componentes/icones-regras');
    const { REGRAS_BASICAS } = await import('./turno');
    for (const regras of Object.values(REGRAS_BASICAS)) {
      for (const r of regras) expect(ICONES_DAS_REGRAS[r.icone], r.nome).toBeTruthy();
    }
  });

  it('o cartão do ataque leva a cor escolhida', () => {
    const p = personagemVazio();
    p.ataques = [{ ...p.ataques[0], nome: 'Arco longo', dano: '1d8', cor: 'azul' }];
    const ataque = opcoesDoTurno(p, 'acao').find((o) => o.origem === 'ataque');
    expect(ataque?.cor).toBe('azul');
    const regra = opcoesDoTurno(p, 'acao').find((o) => o.nome === 'Disparada');
    expect(regra?.icone).toBe('sprint');
  });
});
