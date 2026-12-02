import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Participante } from '../servicos/chamada.service';
import { ChamadaService } from '../servicos/chamada.service';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';

/** `<video [appFluxo]="stream">`: o Angular não liga `srcObject` sozinho. */
@Directive({ selector: 'video[appFluxo]' })
export class FluxoVideo {
  readonly appFluxo = input<MediaStream | null>(null);

  constructor() {
    const video = inject<ElementRef<HTMLVideoElement>>(ElementRef).nativeElement;
    effect(() => {
      const stream = this.appFluxo();
      if (video.srcObject !== stream) video.srcObject = stream;
      if (stream) video.play().catch(() => {});
    });
  }
}

type Modo = 'grade' | 'destaque';

/** A janela de "picture-in-picture" de documento (Chrome e Edge): uma janelinha que fica por cima de tudo. */
interface JanelaPip {
  requestWindow(opcoes: { width: number; height: number }): Promise<Window>;
}

const CHAVE_MODO = 'fichas.camerasModo';

/**
 * Câmeras da mesa (só imagem, sem som). Na mesa do mestre fica no meio da página; na ficha, flutua no canto e
 * pode ser ampliada. Dois jeitos de ver: grade (todos iguais) e destaque (uma câmera grande e as outras numa faixa;
 * clicar numa câmera a destaca). "Desencaixar" leva as câmeras para uma janela à parte, só com elas, numa grade que
 * ocupa a janela toda.
 *
 * A chamada em si é do `ChamadaService` e continua ao trocar entre a mesa e as fichas.
 */
@Component({
  selector: 'app-cameras',
  imports: [FluxoVideo, NgTemplateOutlet],
  host: {
    class: 'cameras',
    '[class.flutuante]': 'flutuante()',
    '[class.faixa]': 'faixa()',
    '[class.ampliada]': 'flutuante() && ampliada()',
  },
  template: `
    <header class="cameras-topo">
      <h2>Câmeras</h2>
      @if (chamada.mesa()) {
        <div class="cameras-controles">
          @if (chamada.temCamera() && !chamada.pausada()) {
            <button
              type="button"
              class="botao-icone ligada"
              (click)="chamada.alternarPausa()"
              title="Desligar a minha câmera"
              aria-label="Desligar a minha câmera"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2.5" y="6" width="13" height="12" rx="2" />
                <path d="M15.5 10.5l6-3.5v10l-6-3.5z" />
              </svg>
            </button>
          } @else {
            <button
              type="button"
              class="botao-icone"
              [disabled]="chamada.entrando()"
              (click)="chamada.ligarCamera()"
              title="Ligar a minha câmera"
              aria-label="Ligar a minha câmera"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2.5" y="6" width="13" height="12" rx="2" />
                <path d="M15.5 10.5l6-3.5v10l-6-3.5zM3 3l18 18" />
              </svg>
            </button>
          }
          <button
            type="button"
            class="botao-icone"
            (click)="mudarModo(modo() === 'grade' ? 'destaque' : 'grade')"
            [title]="modo() === 'grade' ? 'Destacar uma câmera' : 'Ver todos iguais'"
            [attr.aria-label]="modo() === 'grade' ? 'Destacar uma câmera' : 'Ver todos iguais'"
          >
            @if (modo() === 'grade') {
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="4" width="18" height="11" rx="1.5" />
                <rect x="3" y="17" width="5" height="3" rx="1" />
                <rect x="9.5" y="17" width="5" height="3" rx="1" />
                <rect x="16" y="17" width="5" height="3" rx="1" />
              </svg>
            } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="4" width="8" height="7" rx="1.5" />
                <rect x="13" y="4" width="8" height="7" rx="1.5" />
                <rect x="3" y="13" width="8" height="7" rx="1.5" />
                <rect x="13" y="13" width="8" height="7" rx="1.5" />
              </svg>
            }
          </button>
          @if (flutuante()) {
            <button
              type="button"
              class="botao-icone"
              [attr.aria-pressed]="ampliada()"
              (click)="ampliada.set(!ampliada())"
              [title]="ampliada() ? 'Diminuir' : 'Ampliar'"
              [attr.aria-label]="ampliada() ? 'Diminuir as câmeras' : 'Ampliar as câmeras'"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                @if (ampliada()) {
                  <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
                } @else {
                  <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
                }
              </svg>
            </button>
          }
          @if (podeDesencaixar) {
            <button
              type="button"
              class="botao-icone"
              [attr.aria-pressed]="desencaixada()"
              (click)="desencaixada() ? encaixar() : desencaixar()"
              [title]="desencaixada() ? 'Trazer de volta' : 'Desencaixar numa janela à parte'"
              [attr.aria-label]="
                desencaixada() ? 'Trazer as câmeras de volta' : 'Desencaixar as câmeras'
              "
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <rect x="11" y="11" width="8" height="6" rx="1" class="cheio" />
              </svg>
            </button>
          }
          <button
            type="button"
            class="botao-icone cameras-sair"
            (click)="sair()"
            title="Sair da chamada"
            aria-label="Sair da chamada"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9" />
            </svg>
          </button>
        </div>
      }
      @if (flutuante()) {
        <button
          type="button"
          class="botao-icone"
          (click)="porNasAbas.emit()"
          title="Pôr nas abas da ficha (ao lado de Combate, Magias...)"
          aria-label="Pôr as câmeras nas abas da ficha"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4.5" width="18" height="15" rx="2" />
            <path d="M12 4.5v15" />
            <rect x="14" y="8" width="5" height="4" rx="0.8" class="cheio" />
          </svg>
        </button>
        <button
          type="button"
          class="botao-icone"
          (click)="fechar.emit()"
          aria-label="Esconder câmeras"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      }
    </header>

    @if (!chamada.mesa()) {
      <p class="cameras-texto">Só imagem, sem som: use o programa de voz de sempre junto.</p>
      <div class="cameras-acoes">
        <button
          type="button"
          class="botao principal"
          [disabled]="chamada.entrando()"
          (click)="entrar(true)"
        >
          {{ chamada.entrando() ? 'Abrindo a câmera…' : 'Entrar com a câmera' }}
        </button>
        <button type="button" class="botao" [disabled]="chamada.entrando()" (click)="entrar(false)">
          Só assistir
        </button>
      </div>
    } @else {
      @if (desencaixada()) {
        <p class="cameras-texto cameras-fora">
          As câmeras estão numa janela à parte.
          <button type="button" class="botao-texto" (click)="encaixar()">Trazer de volta</button>
        </p>
      }
      <!-- O palco é o que vai para a janela à parte; a casa é onde ele volta. -->
      <div class="cameras-casa" #casa>
        <div class="cameras-palco" #palco [class.em-destaque]="modo() === 'destaque'">
          <!-- Só na janela à parte: grade ou destaque, e trazer de volta. -->
          @if (desencaixada()) {
            <div class="palco-janela-barra">
              <button
                type="button"
                class="botao-icone"
                (click)="mudarModo(modo() === 'grade' ? 'destaque' : 'grade')"
                [title]="modo() === 'grade' ? 'Destacar uma câmera' : 'Ver todos iguais'"
                [attr.aria-label]="modo() === 'grade' ? 'Destacar uma câmera' : 'Ver todos iguais'"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="8" height="7" rx="1.5" />
                  <rect x="13" y="4" width="8" height="7" rx="1.5" />
                  <rect x="3" y="13" width="8" height="7" rx="1.5" />
                  <rect x="13" y="13" width="8" height="7" rx="1.5" />
                </svg>
              </button>
              <button
                type="button"
                class="botao-icone"
                (click)="encaixar()"
                title="Trazer de volta"
                aria-label="Trazer as câmeras de volta"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M14 9l-5 5M9 10v4h4" />
                </svg>
              </button>
            </div>
          }
          @if (modo() === 'destaque' && principal(); as p) {
            <div class="camera-principal">
              <ng-container *ngTemplateOutlet="quadro; context: { $implicit: p }" />
            </div>
            @if (outros().length) {
              <ul class="cameras-faixa">
                @for (o of outros(); track o.id) {
                  <li>
                    <ng-container *ngTemplateOutlet="quadro; context: { $implicit: o }" />
                  </li>
                }
              </ul>
            }
          } @else {
            <ul class="cameras-grade" [style.--colunas]="colunas()">
              @for (p of chamada.participantes(); track p.id) {
                <li>
                  <ng-container *ngTemplateOutlet="quadro; context: { $implicit: p }" />
                </li>
              }
            </ul>
          }
        </div>
      </div>
      @if (chamada.participantes().length === 1) {
        <p class="cameras-texto">Ninguém mais entrou ainda.</p>
      }
    }
    @if (chamada.erro()) {
      <p class="lista-erro" role="alert">{{ chamada.erro() }}</p>
    }

    <ng-template #quadro let-p>
      <button
        type="button"
        class="camera"
        [class.sem-imagem]="!p.camera || !p.stream"
        [class.local]="p.local"
        (click)="destacar(p.id)"
        [title]="'Destacar ' + p.nome"
      >
        <video [appFluxo]="p.stream" autoplay playsinline muted></video>
        <span class="camera-inicial" aria-hidden="true">{{ inicial(p.nome) }}</span>
        <span class="camera-nome">
          {{ p.local ? p.nome + ' (você)' : p.nome }}
          @if (!p.local && !p.conectado) {
            <small>conectando…</small>
          }
        </span>
      </button>
    </ng-template>
  `,
})
export class Cameras {
  readonly mesa = input.required<string>();
  /** Nome que os outros veem embaixo da sua câmera. */
  readonly nome = input.required<string>();
  readonly flutuante = input(false);
  /** Ficha de quem entra (o mestre a vê no lugar dela, na mesa); '' = o mestre. */
  readonly ficha = input('');
  /** As câmeras numa faixa fina de quadros pequenos (a mesa no modo Escudo). */
  readonly faixa = input(false);
  readonly fechar = output<void>();
  /** No painel flutuante da ficha: levar as câmeras para as abas, ao lado de Combate, Magias... */
  readonly porNasAbas = output<void>();

  protected readonly chamada = inject(ChamadaService);
  protected readonly modo = signal<Modo>(
    lerLocal<Modo>(CHAVE_MODO) === 'destaque' ? 'destaque' : 'grade',
  );
  /** Câmera escolhida para o destaque; '' = a primeira de outra pessoa com imagem. */
  protected readonly fixada = signal('');
  protected readonly ampliada = signal(false);
  readonly desencaixada = signal(false);
  private janela: Window | null = null;
  private vigia: ReturnType<typeof setInterval> | undefined;
  private readonly casa = viewChild<ElementRef<HTMLElement>>('casa');
  private readonly palco = viewChild<ElementRef<HTMLElement>>('palco');

  private readonly pip = (window as unknown as { documentPictureInPicture?: JanelaPip })
    .documentPictureInPicture;
  /** A janela à parte (Chrome e Edge) ou, nos outros, o picture-in-picture de um vídeo. */
  protected readonly podeDesencaixar = true;

  /** A câmera grande no modo destaque. */
  protected readonly principal = computed<Participante | null>(() => {
    const todos = this.chamada.participantes();
    return (
      todos.find((p) => p.id === this.fixada()) ??
      todos.find((p) => !p.local && p.camera && p.stream) ??
      todos.find((p) => !p.local) ??
      todos[0] ??
      null
    );
  });
  protected readonly outros = computed(() =>
    this.chamada.participantes().filter((p) => p.id !== this.principal()?.id),
  );
  /** Colunas da grade: o bastante para todos caberem sem rolar, como numa chamada de vídeo. */
  protected readonly colunas = computed(() => {
    const n = this.chamada.participantes().length;
    if (this.flutuante() && !this.ampliada() && !this.desencaixada()) return n > 1 ? 2 : 1;
    // Na janela à parte, quase quadrado: todos cabem na tela, sem rolar.
    if (this.desencaixada()) return Math.max(1, Math.ceil(Math.sqrt(n)));
    return n <= 1 ? 1 : n <= 4 ? 2 : 3;
  });

  constructor() {
    const cancelarRegistro = this.chamada.registrarTela();
    inject(DestroyRef).onDestroy(() => {
      this.encaixar();
      cancelarRegistro();
    });
    // Saiu da chamada: a janela à parte fecha junto.
    effect(() => {
      if (!this.chamada.mesa() && this.desencaixada()) this.encaixar();
    });
  }

  protected entrar(comCamera: boolean): void {
    this.chamada.entrar(this.mesa(), this.nome(), comCamera, this.ficha());
  }

  protected sair(): void {
    this.encaixar();
    this.chamada.sair();
  }

  protected mudarModo(modo: Modo): void {
    this.modo.set(modo);
    gravarLocal(CHAVE_MODO, modo);
  }

  /** Clicar numa câmera a põe em destaque. */
  protected destacar(id: string): void {
    this.fixada.set(id);
    this.mudarModo('destaque');
  }

  protected inicial(nome: string): string {
    return (nome.trim()[0] ?? '?').toUpperCase();
  }

  /** Leva o palco das câmeras para uma janelinha à parte, com o mesmo visual do site. */
  /**
   * Leva as câmeras para uma janela comum do navegador (dá para redimensionar, maximizar e levar a outro monitor),
   * só com elas, numa grade que ocupa a janela toda. Se o navegador bloquear a janela, cai na janelinha por cima de
   * tudo (Chrome e Edge) ou, nos outros, no picture-in-picture do vídeo em destaque.
   */
  async desencaixar(): Promise<void> {
    const palco = this.palco()?.nativeElement;
    if (!palco) return;
    let janela: Window | null = window.open('', 'cameras-da-mesa', 'popup,width=1100,height=680');
    if (!janela && this.pip) {
      janela = await this.pip.requestWindow({ width: 760, height: 480 }).catch(() => null);
    }
    if (!janela) {
      const video = palco.querySelector<HTMLVideoElement>(
        '.camera-principal video, .camera:not(.local):not(.sem-imagem) video',
      );
      video?.requestPictureInPicture().catch(() => {});
      return;
    }
    const doc = janela.document;
    doc.head.replaceChildren();
    doc.body.replaceChildren();
    copiarEstilos(document, doc);
    doc.documentElement.dataset['tema'] = document.documentElement.dataset['tema'];
    doc.documentElement.lang = 'pt-BR';
    doc.body.className = 'cameras-janela';
    doc.title = 'Câmeras da mesa';
    doc.body.append(palco);
    tocarVideos(palco);
    janela.addEventListener('pagehide', () => this.devolver(palco));
    // Fechar a janela pelo X nem sempre avisa: confere de tempos em tempos.
    this.vigia = setInterval(() => {
      if (janela?.closed) this.devolver(palco);
    }, 800);
    this.janela = janela;
    this.desencaixada.set(true);
    janela.focus();
  }

  encaixar(): void {
    if (!this.janela) return;
    const janela = this.janela;
    const palco = this.palco()?.nativeElement;
    if (palco) this.devolver(palco);
    janela.close();
  }

  private devolver(palco: HTMLElement): void {
    clearInterval(this.vigia);
    this.janela = null;
    this.desencaixada.set(false);
    this.casa()?.nativeElement.append(palco);
    tocarVideos(palco);
  }
}

/** Copia as folhas de estilo da página para a janela à parte (as de outro site, como as fontes, vão por link). */
function copiarEstilos(de: Document, para: Document): void {
  for (const folha of Array.from(de.styleSheets)) {
    try {
      const estilo = para.createElement('style');
      estilo.textContent = Array.from(folha.cssRules)
        .map((r) => r.cssText)
        .join('\n');
      para.head.append(estilo);
    } catch {
      if (!folha.href) continue;
      const link = para.createElement('link');
      link.rel = 'stylesheet';
      link.href = folha.href;
      para.head.append(link);
    }
  }
}

/** Um vídeo que muda de documento para de tocar: dá o play de novo. */
function tocarVideos(palco: HTMLElement): void {
  palco.querySelectorAll('video').forEach((v) => v.play().catch(() => {}));
}
