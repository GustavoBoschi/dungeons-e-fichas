import { signal, WritableSignal } from '@angular/core';
import { Borda, Caixa, prenderNaTela, redimensionar, Tamanho } from '../regras/janela';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';

/** As oito bordas de onde se puxa o tamanho (cada uma é um `<span class="janela-borda" data-borda>`). */
export const BORDAS: readonly Borda[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** Abaixo disto (px) o ponteiro ainda conta como clique, não como arrasto. */
const FOLGA_DO_CLIQUE = 4;

/**
 * Enquanto uma janela é arrastada ou redimensionada, nada na página se seleciona (senão o texto da ficha por baixo
 * fica todo marcado).
 */
export function travarSelecao(travar: boolean): void {
  document.documentElement.classList.toggle('mexendo-em-janela', travar);
  if (travar) window.getSelection()?.removeAllRanges();
}

/**
 * Uma janela que flutua na página e a pessoa arrasta e redimensiona à vontade (as câmeras da ficha).
 * Guarda lugar e tamanho neste navegador e nunca deixa a janela sair da tela. `caixa` null = o lugar padrão, que o
 * CSS de cada janela decide.
 */
export class JanelaMovel {
  readonly caixa: WritableSignal<Caixa | null>;
  /** Arrastando ou mudando o tamanho agora (o CSS tira a seleção de texto e as transições). */
  readonly mexendo = signal(false);

  constructor(
    private readonly host: HTMLElement,
    private readonly chave: string,
    private readonly minimo: Tamanho,
  ) {
    this.caixa = signal(lerLocal<Caixa>(chave));
  }

  /**
   * `pointerdown` na janela: arrasta por qualquer ponto que não seja um controle (botão, campo, borda). Os quadros
   * das câmeras são botões, mas arrastam também: um clique de verdade só sai se o ponteiro quase não andou.
   */
  arrastar(evento: PointerEvent): void {
    if (evento.button !== 0) return;
    const alvo = evento.target as HTMLElement;
    if (
      alvo.closest(
        'input, textarea, select, a, button:not(.camera), .janela-borda, [data-sem-arrasto]',
      )
    ) {
      return;
    }
    const inicio = this.medir();
    this.acompanhar(evento, (dx, dy) =>
      this.naArea((c, tela) => prenderNaTela(c, tela, this.minimo), {
        ...inicio,
        x: inicio.x + dx,
        y: inicio.y + dy,
      }),
    );
  }

  /** `pointerdown` numa das bordas: muda o tamanho puxando por ela. */
  puxarBorda(evento: PointerEvent, borda: Borda): void {
    if (evento.button !== 0) return;
    evento.stopPropagation();
    evento.preventDefault();
    const inicio = this.medir();
    this.acompanhar(
      evento,
      (dx, dy) =>
        this.naArea((c, tela) => redimensionar(c, borda, dx, dy, tela, this.minimo), inicio),
      true,
    );
  }

  /** A tela diminuiu (ou a janela mudou por dentro): o lugar guardado volta para dentro dela. */
  manterNaTela(): void {
    const atual = this.caixa();
    if (!atual || this.mexendo()) return;
    const nova = this.naArea((c, tela) => prenderNaTela(c, tela, this.minimo), atual);
    if (JSON.stringify(nova) !== JSON.stringify(atual)) this.caixa.set(nova);
  }

  /** Volta ao lugar padrão. */
  restaurar(): void {
    this.caixa.set(null);
    gravarLocal(this.chave, null);
  }

  private medir(): Caixa {
    const r = this.host.getBoundingClientRect();
    return { x: r.left, y: r.top, largura: r.width, altura: r.height };
  }

  /**
   * Faz a conta na área à direita da lateral (`--lateral`, a largura dela na casca): a janela nunca fica por cima
   * da barra lateral. As regras de `janela.ts` contam a partir do canto da área; aqui se desloca para lá e de volta.
   */
  private naArea(calcular: (c: Caixa, tela: Tamanho) => Caixa, c: Caixa): Caixa {
    const esquerda = parseFloat(getComputedStyle(this.host).getPropertyValue('--lateral')) || 0;
    const tela = { largura: window.innerWidth - esquerda, altura: window.innerHeight };
    const r = calcular({ ...c, x: c.x - esquerda }, tela);
    return { ...r, x: r.x + esquerda };
  }

  private acompanhar(
    evento: PointerEvent,
    calcular: (dx: number, dy: number) => Caixa,
    jaComeca = false,
  ): void {
    const x0 = evento.clientX;
    const y0 = evento.clientY;
    let moveu = jaComeca;
    if (moveu) {
      this.mexendo.set(true);
      travarSelecao(true);
    }
    const mover = (e: PointerEvent) => {
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (!moveu) {
        if (Math.hypot(dx, dy) < FOLGA_DO_CLIQUE) return;
        moveu = true;
        this.mexendo.set(true);
        travarSelecao(true);
      }
      e.preventDefault();
      this.caixa.set(calcular(dx, dy));
    };
    const soltar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      document.removeEventListener('pointercancel', soltar);
      if (!moveu) return;
      this.mexendo.set(false);
      travarSelecao(false);
      gravarLocal(this.chave, this.caixa());
      // O clique que o navegador dispara ao soltar não vale (senão arrastar um quadro também o destacaria).
      const engolir = (e: Event) => e.stopPropagation();
      window.addEventListener('click', engolir, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', engolir, { capture: true }));
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar);
    document.addEventListener('pointercancel', soltar);
  }
}
