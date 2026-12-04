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
import { melhorGrade } from '../regras/grade-cameras';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';
import { BORDAS, JanelaMovel } from './janela-movel';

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
const CHAVE_JANELA = 'fichas.camerasJanela';

/**
 * Câmeras da mesa (só imagem, sem som). Na mesa fica no meio da página; na ficha, é uma janelinha que a pessoa
 * arrasta e redimensiona à vontade, com os quadros refeitos para caber (como no Discord), e o X dela sai da chamada.
 * Dois jeitos de ver: grade (todos iguais) e destaque (uma câmera grande e as outras numa faixa; clicar numa câmera a
 * destaca, clicar na destacada volta à grade). "Desencaixar" leva as câmeras para uma janela à parte, só com elas.
 *
 * A chamada em si é do `ChamadaService` e continua ao trocar entre a mesa e as fichas.
 */
@Component({
  selector: 'app-cameras',
  imports: [FluxoVideo, NgTemplateOutlet],
  host: {
    class: 'cameras',
    '[class.flutuante]': 'flutuante()',
    '[class.encaixada]': 'encaixada()',
    '[class.faixa]': 'faixa()',
    '[class.na-chamada]': '!!chamada.mesa()',
    '[class.mexendo]': 'movel.mexendo()',
    '[style.left.px]': 'flutuante() ? movel.caixa()?.x : null',
    '[style.top.px]': 'flutuante() ? movel.caixa()?.y : null',
    '[style.bottom]': "flutuante() && movel.caixa() ? 'auto' : null",
    '[style.width.px]': 'comTamanho() ? movel.caixa()?.largura : null',
    '[style.height.px]': 'comTamanho() ? movel.caixa()?.altura : null',
    '(pointerdown)': 'flutuante() && movel.arrastar($event)',
  },
  template: `
    @if (!naFicha()) {
      <header class="cameras-topo">
        <h2>Câmeras</h2>
        @if (chamada.mesa()) {
          <div class="cameras-controles">
            <ng-container *ngTemplateOutlet="controles" />
          </div>
        }
      </header>
    } @else if (flutuante()) {
      <!-- Arrastar por qualquer ponto leva a janelinha para outro lugar; a alça só mostra que dá. -->
      <div class="mini-alca" title="Arraste para mudar de lugar" aria-hidden="true">
        <span></span>
      </div>
      @if (comTamanho()) {
        @for (b of BORDAS; track b) {
          <span
            class="janela-borda"
            [attr.data-borda]="b"
            (pointerdown)="movel.puxarBorda($event, b)"
            aria-hidden="true"
          ></span>
        }
      }
    }

    @if (!chamada.mesa() && naFicha()) {
      <div class="mini-entrar">
        <span>Câmeras da mesa</span>
        <button
          type="button"
          class="botao-icone"
          [disabled]="chamada.entrando()"
          (click)="entrar(true)"
          title="Entrar com a câmera"
          aria-label="Entrar com a câmera"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2.5" y="6" width="13" height="12" rx="2" />
            <path d="M15.5 10.5l6-3.5v10l-6-3.5z" />
          </svg>
        </button>
        <button
          type="button"
          class="botao-icone"
          [disabled]="chamada.entrando()"
          (click)="entrar(false)"
          title="Só assistir"
          aria-label="Só assistir"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
        <button
          type="button"
          class="botao-icone"
          (click)="fechar.emit()"
          title="Fechar"
          aria-label="Fechar as câmeras"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    } @else if (!chamada.mesa()) {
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
      @if (desencaixada() && !naFicha()) {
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
            <ul
              class="cameras-grade"
              [style.--colunas]="colunas()"
              [style.--quadro-l.px]="gradeDaJanela()?.largura"
              [style.--quadro-a.px]="gradeDaJanela()?.altura"
            >
              @for (p of chamada.participantes(); track p.id) {
                <li>
                  <ng-container *ngTemplateOutlet="quadro; context: { $implicit: p }" />
                </li>
              }
            </ul>
          }
        </div>
      </div>
      @if (naFicha()) {
        <div class="mini-rodape">
          <span class="mini-quantos">
            @if (desencaixada()) {
              numa janela à parte
            } @else {
              {{ chamada.participantes().length }} na chamada
            }
          </span>
          <div class="cameras-controles">
            <ng-container *ngTemplateOutlet="controles" />
            @if (flutuante() && podeEncaixar()) {
              <button
                type="button"
                class="botao-icone"
                (click)="paraLateral.emit()"
                title="Encaixar na lateral, em cima das rolagens"
                aria-label="Encaixar as câmeras na lateral"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M14 4v16" />
                  <rect x="15.5" y="6" width="4" height="5" rx="0.8" class="cheio" />
                </svg>
              </button>
            } @else if (encaixada()) {
              <button
                type="button"
                class="botao-icone"
                (click)="paraJanelinha.emit()"
                title="Soltar numa janelinha por cima da ficha"
                aria-label="Soltar as câmeras numa janelinha"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <rect x="5.5" y="12" width="8" height="5.5" rx="1" class="cheio" />
                </svg>
              </button>
            }
            <button
              type="button"
              class="botao-icone"
              (click)="fecharESair()"
              title="Fechar e sair da chamada"
              aria-label="Fechar e sair da chamada"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
      } @else if (chamada.participantes().length === 1) {
        <p class="cameras-texto">Ninguém mais entrou ainda.</p>
      }
    }
    @if (chamada.erro()) {
      <p class="lista-erro" role="alert">{{ chamada.erro() }}</p>
    }

    <ng-template #controles>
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
      @if (!naFicha()) {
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
      @if (!naFicha()) {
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
      }
    </ng-template>

    <ng-template #quadro let-p>
      <button
        type="button"
        class="camera"
        [class.sem-imagem]="!p.camera || !p.stream"
        [class.local]="p.local"
        (click)="clicarNoQuadro(p.id)"
        [title]="ehDestacada(p.id) ? 'Ver todos iguais' : 'Destacar ' + p.nome"
      >
        <video [appFluxo]="p.stream" autoplay playsinline muted></video>
        <span class="camera-inicial" aria-hidden="true">{{ inicial(p.nome) }}</span>
        <span class="camera-nome">
          {{ p.local && !desencaixada() ? p.nome + ' (você)' : p.nome }}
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
  /** Na ficha, encaixada na coluna da direita (em cima das rolagens), em vez da janelinha. */
  readonly encaixada = input(false);
  /** A janelinha mostra o botão de encaixar (só em tela larga, onde a coluna da direita existe). */
  readonly podeEncaixar = input(true);
  readonly fechar = output<void>();
  readonly paraLateral = output<void>();
  readonly paraJanelinha = output<void>();
  /** Na ficha (janelinha ou encaixada): poucos símbolos, no pé. */
  protected readonly naFicha = computed(() => this.flutuante() || this.encaixada());

  protected readonly chamada = inject(ChamadaService);
  protected readonly modo = signal<Modo>(
    lerLocal<Modo>(CHAVE_MODO) === 'destaque' ? 'destaque' : 'grade',
  );
  /** Câmera escolhida para o destaque; '' = a primeira de outra pessoa com imagem. */
  protected readonly fixada = signal('');
  readonly desencaixada = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly BORDAS = BORDAS;
  /** A janelinha da ficha: lugar e tamanho escolhidos pela pessoa. */
  protected readonly movel = new JanelaMovel(this.host, CHAVE_JANELA, {
    largura: 220,
    altura: 170,
  });
  /** O tamanho escolhido só vale com as câmeras na janelinha (fora da chamada ela é só uma linha). */
  protected readonly comTamanho = computed(
    () => this.flutuante() && !!this.chamada.mesa() && !this.desencaixada(),
  );
  /** A área das câmeras: a da janela à parte ou a da janelinha (mudam quando a pessoa mexe no tamanho). */
  private readonly areaDaJanela = signal({ largura: 0, altura: 0 });
  private readonly areaDaCasa = signal({ largura: 0, altura: 0 });
  /**
   * Em grade, na janela à parte e na janelinha: o tamanho de cada quadro para todos caberem o maior possível, refeito
   * a cada mudança de tamanho e a cada pessoa que entra ou sai (como no Discord).
   */
  protected readonly gradeDaJanela = computed(() => {
    if (this.modo() !== 'grade') return null;
    const area = this.desencaixada()
      ? this.areaDaJanela()
      : this.flutuante()
        ? this.areaDaCasa()
        : null;
    if (!area?.largura || !area.altura) return null;
    // O espaço entre os quadros é o do CSS de cada lugar (8 px na janela à parte, 6 na janelinha).
    const espaco = this.desencaixada() ? 8 : 6;
    const proporcao = this.desencaixada() ? 16 / 9 : 4 / 3;
    return melhorGrade(
      this.chamada.participantes().length,
      area.largura,
      area.altura,
      proporcao,
      espaco,
    );
  });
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
    // Na janela à parte, quase quadrado: todos cabem na tela, sem rolar.
    if (this.desencaixada()) return Math.max(1, Math.ceil(Math.sqrt(n)));
    // Encaixada, a coluna é estreita: no máximo duas lado a lado.
    if (this.encaixada()) return n <= 1 ? 1 : 2;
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
    // A tela diminuiu: a janelinha volta para dentro dela.
    const manterNaTela = () => this.flutuante() && this.movel.manterNaTela();
    window.addEventListener('resize', manterNaTela);
    // O espaço das câmeras dentro da janelinha, para a grade caber nele.
    const medirCasa = new ResizeObserver(([e]) =>
      this.areaDaCasa.set({ largura: e.contentRect.width, altura: e.contentRect.height }),
    );
    effect(() => {
      const casa = this.casa()?.nativeElement;
      medirCasa.disconnect();
      if (casa && this.flutuante()) medirCasa.observe(casa);
    });
    inject(DestroyRef).onDestroy(() => {
      medirCasa.disconnect();
      window.removeEventListener('resize', manterNaTela);
    });
  }

  protected entrar(comCamera: boolean): void {
    this.chamada.entrar(this.mesa(), this.nome(), comCamera, this.ficha());
  }

  protected sair(): void {
    this.encaixar();
    this.chamada.sair();
  }

  /** O X da janelinha: fecha e sai da chamada. */
  protected fecharESair(): void {
    this.sair();
    this.fechar.emit();
  }

  protected ehDestacada(id: string): boolean {
    return this.modo() === 'destaque' && this.principal()?.id === id;
  }

  /** Clicar numa câmera a destaca; clicar na destacada volta todos iguais. */
  protected clicarNoQuadro(id: string): void {
    if (this.ehDestacada(id)) this.mudarModo('grade');
    else this.destacar(id);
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
    // A área das câmeras é a janela menos a margem (12 px de cada lado, a do `.cameras-janela`).
    const medir = () =>
      this.areaDaJanela.set({
        largura: Math.max(0, janela!.innerWidth - 24),
        altura: Math.max(0, janela!.innerHeight - 24),
      });
    medir();
    janela.addEventListener('resize', medir);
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
