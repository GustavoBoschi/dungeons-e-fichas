import { computed, inject, Injectable, signal } from '@angular/core';
import { novoId } from '../modelos/personagem';
import {
  ModoD20,
  ResultadoD20,
  ResultadoExpressao,
  rolarD20,
  rolarExpressao,
} from '../regras/dados';
import { gravarLocal, lerLocal } from './armazenamento';
import { Cancelar, NuvemService } from './nuvem.service';

export interface Rolagem {
  id: string;
  quando: number;
  personagem: string;
  rotulo: string;
  d20?: ResultadoD20;
  expressao?: ResultadoExpressao;
  dano?: ResultadoExpressao;
  tipoDano?: string;
  /** Aviso sem dados: magia conjurada, descanso, dano recebido. */
  texto?: string;
  /** Ficha onde a rolagem aconteceu. */
  fichaId?: string;
  /** Feita pelo mestre, na ficha aberta pela mesa. */
  mestre?: boolean;
  /** Cor de quem rolou (escolhida no painel), para achar cada um no chat. */
  cor?: string;
}

const CHAVE = 'fichas.rolagens';
const CHAVE_ATIVAS = 'fichas.rolagensAtivas';
/** Depois de um 20 natural no acerto, o próximo dano daquela arma sai crítico se rolado dentro deste tempo. */
const CRITICO_VALE_MS = 3 * 60_000;
/** Até quando cada ficha da nuvem teve o painel limpo neste navegador: { fichaId: ms }. */
const CHAVE_LIMPEZA = 'fichas.rolagensLimpas';
const MAX_ROLAGENS = 100;

/** Shift = vantagem, Ctrl/Alt/Cmd = desvantagem; sem tecla vale o modo escolhido no painel. */
function modoDoEvento(evento: MouseEvent | undefined, escolhido: ModoD20): ModoD20 {
  if (evento?.shiftKey) return 'vantagem';
  if (evento?.ctrlKey || evento?.altKey || evento?.metaKey) return 'desvantagem';
  return escolhido;
}

/**
 * Histórico de rolagens.
 * Sem nuvem fica neste navegador (todas as fichas juntas). Com a nuvem, cada ficha tem o seu na nuvem:
 * o painel mostra o da ficha aberta e a mesa do mestre junta o de todas.
 */
@Injectable({ providedIn: 'root' })
export class RolagensService {
  private readonly nuvem = inject(NuvemService);
  private readonly locais = signal<Rolagem[]>(lerLocal<Rolagem[]>(CHAVE) ?? []);
  /** Rolagens da ficha aberta vindas da nuvem; null = sem nuvem ou sem ficha aberta. */
  private readonly remotas = signal<Rolagem[] | null>(null);
  private readonly limpoAte = signal(0);
  private ficha: { id: string; mestre: boolean } | null = null;
  /** Arma (chave) cujo último acerto foi 20 natural, e quando. */
  private readonly criticos = new Map<string, number>();
  private pararDeOuvir: Cancelar | undefined;

  readonly lista = computed(() => {
    const remotas = this.remotas();
    if (remotas === null) return this.locais();
    const desde = this.limpoAte();
    return remotas.filter((r) => r.quando > desde);
  });
  /**
   * O painel de Rolagens está aberto na ficha. Os dados só rolam com ele aberto (é onde o resultado aparece);
   * fechado, os cliques de rolar não fazem nada. Avisos sem dados (dano recebido, descanso) continuam.
   */
  readonly painelAberto = signal(false);
  /**
   * A pessoa ligou as rolagens no painel ("Ativar rolagens"). Lembrado neste navegador. Os dados só rolam com o
   * painel aberto e as rolagens ativas.
   */
  readonly ativas = signal(lerLocal<boolean>(CHAVE_ATIVAS) === true);
  readonly podeRolar = computed(() => this.painelAberto() && this.ativas());
  /** Pisca o botão "Ativar rolagens" quando alguém tenta rolar com elas desligadas. */
  readonly lembrandoAtivar = signal(false);
  /** Cor de quem está rolando nesta ficha (vai em cada rolagem). */
  readonly cor = signal('');
  /** Vale para a próxima rolagem de d20 e volta a normal depois dela. */
  readonly modo = signal<ModoD20>('normal');

  /** A ficha aberta: as rolagens passam a ser dela. `mestre` marca as feitas pelo mestre. */
  abrirFicha(id: string, mestre: boolean): void {
    this.fecharFicha();
    this.ficha = { id, mestre };
    if (!this.nuvem.ativa) return;
    this.limpoAte.set(lerLocal<Record<string, number>>(CHAVE_LIMPEZA)?.[id] ?? 0);
    this.remotas.set([]);
    this.pararDeOuvir = this.nuvem.observarRolagens(id, (lista) => this.remotas.set(lista));
  }

  fecharFicha(): void {
    this.pararDeOuvir?.();
    this.pararDeOuvir = undefined;
    this.ficha = null;
    this.remotas.set(null);
  }

  ativar(ligar: boolean): void {
    this.ativas.set(ligar);
    gravarLocal(CHAVE_ATIVAS, ligar);
  }

  lembrarAtivar(): void {
    this.lembrandoAtivar.set(false);
    setTimeout(() => {
      this.lembrandoAtivar.set(true);
      setTimeout(() => this.lembrandoAtivar.set(false), 1200);
    });
  }

  private adicionar(r: Omit<Rolagem, 'id' | 'quando'>): void {
    const rolagem: Rolagem = { ...r, id: novoId(), quando: Date.now() };
    if (this.cor()) rolagem.cor = this.cor();
    if (this.ficha) {
      rolagem.fichaId = this.ficha.id;
      if (this.ficha.mestre) rolagem.mestre = true;
    }
    if (this.nuvem.ativa && this.ficha) {
      // Volta pelo observador na hora (o Firestore avisa antes mesmo de o servidor confirmar).
      this.nuvem.gravarRolagem(this.ficha.id, rolagem);
      return;
    }
    this.locais.update((l) => [...l, rolagem].slice(-MAX_ROLAGENS));
    gravarLocal(CHAVE, this.locais());
  }

  private modoDaVez(evento?: MouseEvent): ModoD20 {
    const modo = modoDoEvento(evento, this.modo());
    this.modo.set('normal');
    return modo;
  }

  teste(personagem: string, rotulo: string, bonus: number, evento?: MouseEvent): void {
    if (!this.podeRolar()) return;
    this.adicionar({ personagem, rotulo, d20: rolarD20(bonus, this.modoDaVez(evento)) });
  }

  /**
   * Rola só o acerto (d20 + bônus). Com `arma`, um 20 natural fica guardado: o próximo `dano` dessa arma
   * sai crítico (dados dobrados).
   */
  ataque(
    personagem: string,
    rotulo: string,
    bonus: number,
    evento?: MouseEvent,
    arma?: string,
  ): void {
    if (!this.podeRolar()) return;
    const d20 = rolarD20(bonus, this.modoDaVez(evento));
    if (arma) {
      if (d20.natural === 20) this.criticos.set(arma, Date.now());
      else this.criticos.delete(arma);
    }
    this.adicionar({ personagem, rotulo, d20 });
  }

  /** Rola o dano. Sai crítico se o último acerto da `arma` foi 20 natural. Devolve false se a expressão for inválida. */
  dano(
    personagem: string,
    rotulo: string,
    expressao: string,
    tipoDano: string,
    arma?: string,
  ): boolean {
    if (!this.podeRolar()) return false;
    const quando = arma ? this.criticos.get(arma) : undefined;
    const critico = quando !== undefined && Date.now() - quando < CRITICO_VALE_MS;
    const resultado = rolarExpressao(expressao, { dobrarDados: critico });
    if (!resultado) return false;
    if (arma) this.criticos.delete(arma);
    this.adicionar({
      personagem,
      rotulo: critico ? `${rotulo} (crítico)` : rotulo,
      expressao: resultado,
      tipoDano: tipoDano || undefined,
    });
    return true;
  }

  /** Devolve false se a expressão não for válida. */
  livre(personagem: string, expressao: string, rotulo?: string): boolean {
    if (!this.podeRolar()) return false;
    const resultado = rolarExpressao(expressao);
    if (!resultado) return false;
    this.adicionar({ personagem, rotulo: rotulo ?? resultado.expressao, expressao: resultado });
    return true;
  }

  mensagem(personagem: string, rotulo: string, texto: string): void {
    this.adicionar({ personagem, rotulo, texto });
  }

  /** Na nuvem, limpa só a vista deste navegador: o mestre continua vendo o histórico da mesa. */
  limpar(): void {
    if (this.remotas() !== null && this.ficha) {
      const agora = Date.now();
      this.limpoAte.set(agora);
      gravarLocal(CHAVE_LIMPEZA, {
        ...lerLocal<Record<string, number>>(CHAVE_LIMPEZA),
        [this.ficha.id]: agora,
      });
      return;
    }
    this.locais.set([]);
    gravarLocal(CHAVE, []);
  }
}
