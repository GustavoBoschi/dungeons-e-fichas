import { createEnvironmentInjector, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizarPersonagem, novoId, Personagem } from '../modelos/personagem';
import { EstadoFicha } from './estado-ficha.service';
import { FichasService } from './fichas.service';
import { Cancelar, FichaRemota, NuvemService } from './nuvem.service';
import { Dados3dService } from './dados-3d.service';
import { Rolagem, RolagensService } from './rolagens.service';

/** O "Firestore" em memória, compartilhado pelas abas do teste. Avisa os ouvintes na hora, como o SDK faz. */
class Banco {
  fichas = new Map<string, { json: string; sessao: string }>();
  rolagens = new Map<string, Rolagem[]>();
  private ouvintesFicha = new Map<string, Set<() => void>>();
  private ouvintesRolagens = new Map<string, Set<() => void>>();

  ouvir(mapa: Map<string, Set<() => void>>, id: string, f: () => void): Cancelar {
    if (!mapa.has(id)) mapa.set(id, new Set());
    mapa.get(id)!.add(f);
    f();
    return () => mapa.get(id)!.delete(f);
  }
  avisar(mapa: Map<string, Set<() => void>>, id: string): void {
    mapa.get(id)?.forEach((f) => f());
  }

  nuvem(): NuvemService {
    const banco = this;
    const sessao = novoId();
    const falsa = {
      ativa: true,
      sessao,
      erro: signal(''),
      gravacoes: 0,
      gravarFicha(p: Personagem) {
        falsa.gravacoes++;
        banco.fichas.set(p.id, { json: JSON.stringify(p), sessao });
        banco.avisar(banco.ouvintesFicha, p.id);
        return Promise.resolve();
      },
      excluirFicha(id: string) {
        banco.fichas.delete(id);
        banco.avisar(banco.ouvintesFicha, id);
        return Promise.resolve();
      },
      observarFicha(id: string, aoMudar: (f: FichaRemota | null) => void) {
        return banco.ouvir(banco.ouvintesFicha, id, () => {
          const d = banco.fichas.get(id);
          aoMudar(
            d
              ? {
                  personagem: normalizarPersonagem(JSON.parse(d.json)),
                  daSessao: d.sessao === sessao,
                  mesa: null,
                }
              : null,
          );
        });
      },
      gravarRolagem(fichaId: string, r: Rolagem) {
        banco.rolagens.set(fichaId, [
          ...(banco.rolagens.get(fichaId) ?? []),
          JSON.parse(JSON.stringify(r)),
        ]);
        banco.avisar(banco.ouvintesRolagens, fichaId);
        return Promise.resolve();
      },
      observarRolagens(fichaId: string, aoMudar: (l: Rolagem[]) => void) {
        return banco.ouvir(banco.ouvintesRolagens, fichaId, () =>
          aoMudar([...(banco.rolagens.get(fichaId) ?? [])]),
        );
      },
    };
    return falsa as unknown as NuvemService;
  }
}

/** Uma aba do navegador: serviços próprios, mesmo banco. */
function abrirAba(banco: Banco) {
  const nuvem = banco.nuvem();
  const injetor = createEnvironmentInjector(
    [FichasService, RolagensService, EstadoFicha, { provide: NuvemService, useValue: nuvem }],
    TestBed.inject(EnvironmentInjector),
  );
  // Sem os dados 3D: a rolagem entra no chat na hora.
  injetor.get(Dados3dService).ligado.set(false);
  injetor.get(RolagensService).painelAberto.set(true);
  injetor.get(RolagensService).ativas.set(true);
  return {
    nuvem: nuvem as NuvemService & { gravacoes: number },
    fichas: injetor.get(FichasService),
    rolagens: injetor.get(RolagensService),
    estado: injetor.get(EstadoFicha),
    fechar: () => injetor.destroy(),
  };
}

describe('sincronia entre jogador e mestre (nuvem falsa)', () => {
  let banco: Banco;
  let jogador: ReturnType<typeof abrirAba>;
  let mestre: ReturnType<typeof abrirAba>;
  let id: string;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    banco = new Banco();
    // As duas abas nascem antes da ficha: o mestre não a tem guardada no navegador dele.
    jogador = abrirAba(banco);
    mestre = abrirAba(banco);
    const p = jogador.fichas.criar();
    p.nome = 'Vutha';
    p.pvMax = 30;
    p.pvAtual = 30;
    jogador.fichas.salvar(p);
    id = p.id;
    jogador.estado.carregar(id);
  });

  afterEach(() => {
    jogador.fechar();
    mestre.fechar();
    vi.useRealTimers();
  });

  /** O mesmo jogador com a ficha aberta em outro aparelho (a ficha está na lista da conta dele lá também). */
  function outroAparelho() {
    const aba = abrirAba(banco);
    aba.fichas.fichas.set([structuredClone(jogador.fichas.obter(id)!)]);
    aba.estado.carregar(id);
    return aba;
  }

  it('o mestre abre pela nuvem uma ficha que não está no navegador dele, só para ver', () => {
    expect(mestre.fichas.ehLocal(id)).toBe(false);
    mestre.estado.carregar(id, true);
    expect(mestre.estado.situacao()).toBe('pronta');
    expect(mestre.estado.personagem()?.nome).toBe('Vutha');
    expect(mestre.estado.somenteLeitura()).toBe(true);
    expect(jogador.estado.somenteLeitura()).toBe(false);
  });

  it('o mestre só vê: o que mudar na ficha do jogador não é gravado', () => {
    mestre.estado.carregar(id, true);
    const antes = mestre.nuvem.gravacoes;
    mestre.estado.personagem()!.pvAtual = 12;
    mestre.estado.salvarDepois();
    vi.advanceTimersByTime(600);

    expect(mestre.nuvem.gravacoes).toBe(antes);
    expect(JSON.parse(banco.fichas.get(id)!.json).pvAtual).toBe(30);
    expect(jogador.estado.personagem()?.pvAtual).toBe(30);
    // A ficha do jogador não vai parar na lista do mestre.
    expect(mestre.fichas.fichas()).toHaveLength(0);
  });

  it('a mudança no outro aparelho aparece ao vivo, na ficha e na lista', () => {
    const outro = outroAparelho();
    outro.estado.personagem()!.pvAtual = 12;
    outro.estado.salvarDepois();
    vi.advanceTimersByTime(600);

    expect(jogador.estado.personagem()?.pvAtual).toBe(12);
    expect(jogador.estado.mudouFora()).toBeGreaterThan(0);
    expect(jogador.fichas.obter(id)?.pvAtual).toBe(12);
    outro.fechar();
  });

  it('edições ao mesmo tempo em campos diferentes se juntam', () => {
    const outro = outroAparelho();
    jogador.estado.personagem()!.nome = 'Vutha, a Rubra';
    jogador.estado.salvarDepois();

    outro.estado.personagem()!.pvAtual = 5;
    outro.estado.salvarDepois();
    vi.advanceTimersByTime(600);

    for (const aba of [jogador, outro]) {
      expect(aba.estado.personagem()?.nome).toBe('Vutha, a Rubra');
      expect(aba.estado.personagem()?.pvAtual).toBe(5);
    }
    expect(JSON.parse(banco.fichas.get(id)!.json)).toMatchObject({
      nome: 'Vutha, a Rubra',
      pvAtual: 5,
    });
    outro.fechar();
  });

  it('a versão de fora entra no mesmo objeto (modais abertos continuam ligados)', () => {
    const outro = outroAparelho();
    const objeto = jogador.estado.personagem();
    outro.estado.personagem()!.ca = 18;
    outro.estado.salvarDepois();
    vi.advanceTimersByTime(600);
    expect(jogador.estado.personagem()).toBe(objeto);
    expect(objeto?.ca).toBe(18);
    outro.fechar();
  });

  it('clique sem mudança não grava na nuvem', () => {
    const antes = jogador.nuvem.gravacoes;
    jogador.estado.salvarDepois();
    vi.advanceTimersByTime(600);
    expect(jogador.nuvem.gravacoes).toBe(antes);

    jogador.estado.personagem()!.ca = 16;
    jogador.estado.salvarDepois();
    vi.advanceTimersByTime(600);
    expect(jogador.nuvem.gravacoes).toBe(antes + 1);
  });

  it('o mestre vê as rolagens da ficha do jogador, mas não rola nela', () => {
    jogador.rolagens.teste('Vutha', 'Percepção', 3);
    mestre.estado.carregar(id, true);
    TestBed.tick();
    expect(mestre.rolagens.visitante()).toBe(true);
    mestre.rolagens.teste('Vutha', 'Atletismo', 5);

    const noBanco = banco.rolagens.get(id) ?? [];
    expect(noBanco.map((r) => r.rotulo)).toEqual(['Percepção']);
    expect(mestre.rolagens.lista().map((r) => r.rotulo)).toEqual(['Percepção']);
  });

  it('limpar o painel na nuvem só esconde neste navegador', () => {
    jogador.rolagens.teste('Vutha', 'Atletismo', 5);
    vi.advanceTimersByTime(10);
    jogador.rolagens.limpar();
    expect(jogador.rolagens.lista()).toHaveLength(0);
    expect(banco.rolagens.get(id)).toHaveLength(1);
  });

  it('ficha excluída pelo jogador some para o mestre', () => {
    mestre.estado.carregar(id, true);
    jogador.fichas.excluir(id);
    mestre.estado.carregar(id, true);
    expect(mestre.estado.situacao()).toBe('ausente');
  });
});
