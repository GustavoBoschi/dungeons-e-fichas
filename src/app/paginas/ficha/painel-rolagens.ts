import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ChatRolagens } from '../../componentes/chat-rolagens';
import { Iniciativa, NaIniciativa } from '../../componentes/iniciativa';
import { EntregasService } from '../../servicos/entregas.service';
import { travarSelecao } from '../../componentes/janela-movel';
import { SeletorCor } from '../../componentes/seletor-cor';
import { lerEntradaDoChat, MAX_MENSAGEM } from '../../regras/entrada-do-chat';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';
import { Dados3dService } from '../../servicos/dados-3d.service';

const CHAVE_LARGURA = 'fichas.rolagensLargura';
const LARGURA_PADRAO = 340;
const LARGURA_MINIMA = 280;

/**
 * O painel de rolagens da ficha, encaixado à direita: a borda esquerda muda a largura (a ficha ocupa o resto). O campo
 * de baixo manda dados (`2d6+3`) ou uma mensagem de texto.
 */
@Component({
  selector: 'app-painel-rolagens',
  imports: [ChatRolagens, SeletorCor, Iniciativa, NgTemplateOutlet],
  templateUrl: './painel-rolagens.html',
  host: {
    class: 'painel-rolagens',
    role: 'complementary',
    'aria-label': 'Rolagens',
    '[style.width.px]': 'largura()',
    '(document:click)': 'fecharVolumeFora($event)',
  },
})
export class PainelRolagens {
  /** Nome usado nas rolagens livres e nas mensagens. */
  readonly personagem = input('');
  /** Só o mestre (ficha aberta pela mesa) pode limpar o chat. */
  readonly podeLimpar = input(false);
  readonly fechar = output<void>();

  protected readonly rolagens = inject(RolagensService);
  protected readonly dados3d = inject(Dados3dService);
  protected readonly estado = inject(EstadoFicha);
  private readonly entregas = inject(EntregasService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly MAX_MENSAGEM = MAX_MENSAGEM;
  protected readonly largura = signal(lerLocal<number>(CHAVE_LARGURA) ?? LARGURA_PADRAO);
  protected readonly corAtual = computed(() => this.estado.personagem()?.corRolagens ?? '');
  protected readonly invalida = signal(false);
  /** A barra de volume dos dados aberta. */
  protected readonly volumeAberto = signal(false);
  private readonly volume = viewChild<ElementRef<HTMLElement>>('volume');
  /** A ficha aberta, quando é de quem está vendo: o filtro "Minhas" do chat. */
  protected readonly minhaFicha = computed(() =>
    this.estado.somenteLeitura() ? '' : (this.estado.personagem()?.id ?? ''),
  );

  /** As fichas da mesa para a iniciativa: a aberta (se é de quem vê) e as outras da mesa. */
  protected readonly participantes = computed<NaIniciativa[]>(() => {
    const p = this.estado.personagem();
    const propria =
      p && !this.estado.somenteLeitura() ? [{ id: p.id, nome: p.nome || 'Sem nome' }] : [];
    return [...propria, ...this.entregas.destinos()];
  });
  protected readonly editaveis = computed(
    () => new Set(this.minhaFicha() ? [this.minhaFicha()] : []),
  );

  /** Fecha a barra de volume ao clicar fora dela. */
  protected fecharVolumeFora(evento: MouseEvent): void {
    const caixa = this.volume()?.nativeElement;
    if (this.volumeAberto() && caixa && !evento.composedPath().includes(caixa))
      this.volumeAberto.set(false);
  }

  constructor() {
    // A cor da ficha aberta vai em cada rolagem.
    effect(() => this.rolagens.cor.set(this.corAtual()));
  }

  /** Só com as rolagens desativadas: ativas, a cor fica travada. */
  protected escolherCor(cor: string): void {
    const p = this.estado.personagem();
    if (!p || this.rolagens.ativas()) return;
    p.corRolagens = p.corRolagens === cor ? '' : cor;
    this.estado.personagem.set(p);
    this.estado.salvarDepois();
  }

  /** Dados rolam; o resto vai como mensagem. */
  protected enviar(campo: HTMLInputElement): void {
    const quem = this.personagem() || 'Sem nome';
    const entrada = lerEntradaDoChat(campo.value);
    let ok = false;
    switch (entrada.tipo) {
      case 'vazia':
        return;
      case 'dados':
        ok = this.rolagens.livre(quem, entrada.expressao);
        break;
      case 'mensagem':
        ok = this.rolagens.falar(quem, entrada.texto);
        break;
    }
    this.invalida.set(entrada.tipo === 'dados-invalidos');
    if (ok) campo.value = '';
  }

  /** Puxar a borda esquerda muda a largura do painel (a ficha ocupa o resto). */
  protected puxarLargura(evento: PointerEvent): void {
    if (evento.button !== 0) return;
    evento.preventDefault();
    const x0 = evento.clientX;
    const inicio = this.host.getBoundingClientRect().width;
    const maxima = () => Math.max(LARGURA_MINIMA, Math.min(720, window.innerWidth * 0.6));
    travarSelecao(true);
    const mover = (e: PointerEvent) =>
      this.largura.set(
        Math.round(Math.min(maxima(), Math.max(LARGURA_MINIMA, inicio - (e.clientX - x0)))),
      );
    const soltar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      travarSelecao(false);
      gravarLocal(CHAVE_LARGURA, this.largura());
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar);
  }
}
