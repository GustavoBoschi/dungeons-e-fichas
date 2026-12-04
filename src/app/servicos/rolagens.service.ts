import { MAX_MENSAGEM } from '../regras/entrada-do-chat';
import { computed, inject, Injectable, signal } from '@angular/core';
import { novoId } from '../modelos/personagem';
import {
  ModoD20,
  ResultadoD20,
  ResultadoExpressao,
  rolarD20,
  rolarExpressao,
} from '../regras/dados';
import { notacaoDos3d } from '../regras/dados-3d';
import { gravarLocal, lerLocal } from './armazenamento';
import { Dados3dService } from './dados-3d.service';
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
  /** Cor de quem rolou (escolhida no painel), para achar cada um no chat. */
  cor?: string;
  /** Mensagem de texto escrita no chat (o texto vai em `texto`, sem rótulo). */
  fala?: boolean;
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

/** Mensagens mostradas de uma vez no painel, juntando as fichas da mesa. */
const MAX_NO_PAINEL = 200;

/**
 * Histórico de rolagens.
 * Sem nuvem fica neste navegador (todas as fichas juntas). Com a nuvem, cada ficha tem o seu na nuvem: o painel da
 * ficha mostra o dela e, com a ficha numa mesa, o de todas as fichas da mesa (o chat da mesa), como a mesa do mestre.
 *
 * Na ficha de outra pessoa (`visitante`), o painel só mostra: ninguém rola na ficha dos outros.
 */
@Injectable({ providedIn: 'root' })
export class RolagensService {
  private readonly nuvem = inject(NuvemService);
  private readonly dados3d = inject(Dados3dService);
  private readonly locais = signal<Rolagem[]>(lerLocal<Rolagem[]>(CHAVE) ?? []);
  /** Rolagens vindas da nuvem, por ficha (a aberta e as da mesa dela). */
  private readonly porFicha = signal<Record<string, Rolagem[]>>({});
  /** O painel mostra as da nuvem (há uma ficha aberta com a nuvem ligada). */
  private readonly naNuvem = signal(false);
  private readonly ouvintes = new Map<string, Cancelar>();
  private pararMesa: Cancelar | undefined;
  private mesaAcompanhada: string | null = null;
  private readonly limpoAte = signal(0);
  private ficha: { id: string } | null = null;
  /** Arma (chave) cujo último acerto foi 20 natural, e quando. */
  private readonly criticos = new Map<string, number>();
  /** A hora da última rolagem registrada aqui (ms). */
  private ultimoQuando = 0;

  readonly lista = computed(() => {
    if (!this.naNuvem()) return this.locais();
    const desde = this.limpoAte();
    return Object.values(this.porFicha())
      .flat()
      .filter((r) => r.quando > desde)
      .sort((a, b) => a.quando - b.quando)
      .slice(-MAX_NO_PAINEL);
  });
  /** A ficha aberta é de outra pessoa: o painel só mostra as rolagens, sem rolar. */
  readonly visitante = signal(false);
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
  readonly podeRolar = computed(() => this.painelAberto() && this.ativas() && !this.visitante());
  /** Pisca o botão "Ativar rolagens" quando alguém tenta rolar com elas desligadas. */
  readonly lembrandoAtivar = signal(false);
  /** Cor de quem está rolando nesta ficha (vai em cada rolagem). */
  readonly cor = signal('');
  /** Vale para a próxima rolagem de d20 e volta a normal depois dela. */
  readonly modo = signal<ModoD20>('normal');

  /** A ficha aberta: as rolagens passam a ser dela. */
  abrirFicha(id: string): void {
    this.fecharFicha();
    this.ficha = { id };
    if (!this.nuvem.ativa) return;
    this.limpoAte.set(lerLocal<Record<string, number>>(CHAVE_LIMPEZA)?.[id] ?? 0);
    this.naNuvem.set(true);
    this.ouvir(id);
  }

  private ouvir(fichaId: string): void {
    if (this.ouvintes.has(fichaId)) return;
    this.ouvintes.set(
      fichaId,
      this.nuvem.observarRolagens(fichaId, (lista) =>
        this.porFicha.update((p) => ({ ...p, [fichaId]: lista })),
      ),
    );
  }

  private parar(fichaId: string): void {
    this.ouvintes.get(fichaId)?.();
    this.ouvintes.delete(fichaId);
    this.porFicha.update(({ [fichaId]: _, ...resto }) => resto);
  }

  /**
   * A mesa em que a ficha aberta está (null = nenhuma): o painel passa a juntar as rolagens de todas as fichas dela,
   * e acompanha quem entra e sai da mesa.
   */
  acompanharMesa(mesaId: string | null): void {
    if (mesaId === this.mesaAcompanhada || !this.ficha || !this.nuvem.ativa) return;
    this.mesaAcompanhada = mesaId;
    this.pararMesa?.();
    this.pararMesa = undefined;
    const propria = this.ficha.id;
    const manter = (ids: Set<string>) => {
      for (const id of [...this.ouvintes.keys()]) if (!ids.has(id)) this.parar(id);
      for (const id of ids) this.ouvir(id);
    };
    if (!mesaId) {
      manter(new Set([propria]));
      return;
    }
    this.pararMesa = this.nuvem.observarMesa(mesaId, (m) =>
      manter(new Set([propria, ...(m?.fichas ?? [])])),
    );
  }

  fecharFicha(): void {
    this.pararMesa?.();
    this.pararMesa = undefined;
    this.mesaAcompanhada = null;
    for (const id of [...this.ouvintes.keys()]) this.parar(id);
    this.ficha = null;
    this.naNuvem.set(false);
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

  /**
   * Com os dados 3D ligados, a rolagem com dados primeiro cai na tela (só para quem rolou) e entra no chat depois que
   * o total aparece; sem eles, ou sem dados (texto, avisos), entra na hora.
   */
  private adicionar(r: Omit<Rolagem, 'id' | 'quando'>): void {
    // Na ficha dos outros nada se grava (as regras também recusariam).
    if (this.visitante()) return;
    const resultado = r.d20 ?? r.expressao;
    const notacao = this.dados3d.ligado() && resultado ? notacaoDos3d(r) : null;
    if (!notacao || !resultado) {
      this.registrar(r);
      return;
    }
    void this.dados3d
      .mostrar({ notacao, cor: this.cor(), total: resultado.total, rotulo: r.rotulo })
      .then(() => this.registrar(r));
  }

  private registrar(r: Omit<Rolagem, 'id' | 'quando'>): void {
    // A hora ordena o chat: duas rolagens no mesmo milissegundo (a fila dos dados 3D solta várias juntas) ficam
    // uma depois da outra.
    this.ultimoQuando = Math.max(Date.now(), this.ultimoQuando + 1);
    const rolagem: Rolagem = { ...r, id: novoId(), quando: this.ultimoQuando };
    if (this.cor()) rolagem.cor = this.cor();
    if (this.ficha) {
      rolagem.fichaId = this.ficha.id;
    }
    if (this.nuvem.ativa && this.ficha) {
      // Volta pelo observador na hora (o Firestore avisa antes mesmo de o servidor confirmar).
      this.nuvem.gravarRolagem(this.ficha.id, rolagem);
      // A iniciativa rolada pelo site já entra na ordem do combate da mesa.
      if (rolagem.rotulo === 'Iniciativa' && rolagem.d20 && this.mesaAcompanhada) {
        this.nuvem.gravarIniciativa(
          this.mesaAcompanhada,
          this.ficha.id,
          rolagem.personagem,
          rolagem.d20.total,
          'ficha',
        );
      }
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

  /** Uma mensagem de texto no chat (mesmas regras de rolar: rolagens ativas e a ficha de quem escreve). */
  falar(personagem: string, texto: string): boolean {
    const limpo = texto.trim().slice(0, MAX_MENSAGEM);
    if (!this.podeRolar() || !limpo) return false;
    this.adicionar({ personagem, rotulo: '', texto: limpo, fala: true });
    return true;
  }

  /** Na nuvem, limpa só a vista deste navegador: o mestre continua vendo o histórico da mesa. */
  limpar(): void {
    if (this.naNuvem() && this.ficha) {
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
