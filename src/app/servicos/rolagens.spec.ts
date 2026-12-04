import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dados3dService } from './dados-3d.service';
import { RolagensService } from './rolagens.service';

/** Faz o próximo sorteio sair `valor` - 1 no buffer (d20 → `valor`, se `valor` ≤ 20). */
function sortearSempre(bruto: number): void {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((b) => {
    (b as unknown as Uint32Array)[0] = bruto;
    return b;
  });
}

describe('RolagensService: acerto e dano separados', () => {
  let rolagens: RolagensService;

  beforeEach(() => {
    localStorage.clear();
    // Sem os dados 3D: a rolagem entra no chat na hora.
    TestBed.inject(Dados3dService).ligado.set(false);
    rolagens = TestBed.inject(RolagensService);
    rolagens.painelAberto.set(true);
    rolagens.ativas.set(true);
    rolagens.limpar();
  });

  afterEach(() => vi.restoreAllMocks());

  it('o acerto rola só o d20, sem dano', () => {
    rolagens.ataque('Vutha', 'Acerto: Machado', 5, undefined, 'machado');
    const [r] = rolagens.lista();
    expect(r.d20?.total).toBeGreaterThan(5);
    expect(r.dano).toBeUndefined();
  });

  it('o dano rola sozinho, com o tipo', () => {
    sortearSempre(3); // d8 → 4
    expect(rolagens.dano('Vutha', 'Dano: Machado', '1d8+3', 'cortante', 'machado')).toBe(true);
    const [r] = rolagens.lista();
    expect(r.rotulo).toBe('Dano: Machado');
    expect(r.expressao?.total).toBe(7);
    expect(r.tipoDano).toBe('cortante');
  });

  it('depois de um 20 natural, o dano daquela arma sai crítico (uma vez)', () => {
    sortearSempre(19); // d20 → 20
    rolagens.ataque('Vutha', 'Acerto: Machado', 5, undefined, 'machado');
    rolagens.dano('Vutha', 'Dano: Machado', '1d8+3', 'cortante', 'machado');
    rolagens.dano('Vutha', 'Dano: Machado', '1d8+3', 'cortante', 'machado');
    const [, critico, normal] = rolagens.lista();
    expect(critico.rotulo).toBe('Dano: Machado (crítico)');
    expect(critico.expressao?.partes[0].resultados).toHaveLength(2);
    expect(normal.rotulo).toBe('Dano: Machado');
    expect(normal.expressao?.partes[0].resultados).toHaveLength(1);
  });

  it('o crítico de uma arma não vale para outra, e um acerto sem 20 o cancela', () => {
    sortearSempre(19);
    rolagens.ataque('Vutha', 'Acerto: Machado', 5, undefined, 'machado');
    rolagens.dano('Vutha', 'Dano: Adaga', '1d4', 'perfurante', 'adaga');
    expect(rolagens.lista()[1].rotulo).toBe('Dano: Adaga');

    sortearSempre(4); // d20 → 5
    rolagens.ataque('Vutha', 'Acerto: Machado', 5, undefined, 'machado');
    rolagens.dano('Vutha', 'Dano: Machado', '1d8', 'cortante', 'machado');
    expect(rolagens.lista()[3].rotulo).toBe('Dano: Machado');
  });

  it('expressão de dano inválida não rola', () => {
    expect(rolagens.dano('Vutha', 'Dano', 'muito', '', 'x')).toBe(false);
    expect(rolagens.lista()).toHaveLength(0);
  });

  it('com o painel de Rolagens fechado, nenhum dado rola (avisos continuam)', () => {
    rolagens.painelAberto.set(false);
    rolagens.teste('Vutha', 'Atletismo', 5);
    rolagens.ataque('Vutha', 'Acerto: Machado', 5, undefined, 'machado');
    expect(rolagens.dano('Vutha', 'Dano: Machado', '1d12', 'cortante', 'machado')).toBe(false);
    expect(rolagens.livre('Vutha', '2d6')).toBe(false);
    expect(rolagens.lista()).toHaveLength(0);
    rolagens.mensagem('Vutha', 'Descanso curto', 'Recuperou nada.');
    expect(rolagens.lista()).toHaveLength(1);
  });
});
