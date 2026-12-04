import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  aproximar,
  limitarRecorte,
  Quadro,
  Recorte,
  recorteInicial,
  tamanhoNaTela,
  ZOOM_MAXIMO,
} from '../regras/recorte';
import { Modal } from './modal';

/**
 * As duas formas de recorte: o retrato (quadrado, visto também no círculo do cabeçalho) e a capa da mesa (larga,
 * 5 por 2, vista no cartão da mesa). `final` é o tamanho gravado, em px.
 */
const FORMAS = {
  retrato: { titulo: 'Recortar o retrato', proporcao: 1, final: { largura: 512, altura: 512 } },
  capa: {
    titulo: 'Recortar a capa da mesa',
    proporcao: 5 / 2,
    final: { largura: 1000, altura: 400 },
  },
} as const;

export type FormaDoRecorte = keyof typeof FORMAS;

/** A largura do quadro do recorte na tela (px); no celular, o que couber. */
const LARGURA_NA_TELA = { retrato: 300, capa: 420 };
/** Acima disto a imagem reduzida é refeita com menos qualidade (ela vai dentro do documento, no banco). */
const MAXIMO_GRAVADO = 160_000;

/**
 * O recorte de uma imagem: ela aparece num quadro, a pessoa arrasta e aproxima (roda do mouse, pinça ou a barra), vê
 * como fica e o que sai é a imagem já reduzida, como `data:` (WebP; JPEG se o navegador não gerar WebP).
 */
@Component({
  selector: 'app-recorte-imagem',
  imports: [Modal],
  template: `
    <app-modal
      [titulo]="configuracao().titulo"
      [largo]="forma() === 'capa'"
      (fechar)="cancelar.emit()"
    >
      <div class="recorte" [class.recorte-capa]="forma() === 'capa'">
        <div
          class="recorte-quadro"
          #quadro
          [style.width.px]="quadroNaTela().largura"
          [style.height.px]="quadroNaTela().altura"
          (pointerdown)="comecar($event)"
          (wheel)="rodar($event)"
        >
          @if (url(); as u) {
            <img
              [src]="u"
              alt=""
              draggable="false"
              [style.left.px]="recorte().x"
              [style.top.px]="recorte().y"
              [style.width.px]="naTela().largura"
              [style.height.px]="naTela().altura"
            />
          }
          @if (forma() === 'retrato') {
            <span class="recorte-circulo" aria-hidden="true"></span>
          }
        </div>
        <div class="recorte-lado">
          <span class="recorte-titulo">Como fica</span>
          <div class="recorte-previas">
            @if (previa(); as p) {
              @if (forma() === 'retrato') {
                <img class="previa-circulo" [src]="p" alt="Prévia no círculo do cabeçalho" />
                <img class="previa-cartao" [src]="p" alt="Prévia no cartão do personagem" />
              } @else {
                <img class="previa-capa" [src]="p" alt="Prévia no cartão da mesa" />
              }
            }
          </div>
          <span class="recorte-titulo">Aproximar</span>
          <div class="recorte-zoom">
            <button
              type="button"
              class="botao-icone"
              (click)="zoomPelaBarra(recorte().zoom - 0.25)"
              aria-label="Afastar"
            >
              −
            </button>
            <input
              type="range"
              min="1"
              [max]="ZOOM_MAXIMO"
              step="0.01"
              [value]="recorte().zoom"
              [style.--progresso.%]="((recorte().zoom - 1) / (ZOOM_MAXIMO - 1)) * 100"
              (input)="zoomPelaBarra($any($event.target).valueAsNumber)"
              aria-label="Aproximar a imagem"
            />
            <button
              type="button"
              class="botao-icone"
              (click)="zoomPelaBarra(recorte().zoom + 0.25)"
              aria-label="Aproximar"
            >
              +
            </button>
          </div>
          <p class="recorte-dica">Arraste a imagem para escolher a parte que aparece.</p>
        </div>
      </div>
      <div modal-rodape class="recorte-rodape">
        <button type="button" class="botao" (click)="cancelar.emit()">Cancelar</button>
        <button type="button" class="botao principal" [disabled]="!url()" (click)="gravar()">
          Usar esta imagem
        </button>
      </div>
    </app-modal>
  `,
})
export class RecorteImagem implements OnInit {
  readonly arquivo = input.required<Blob>();
  readonly forma = input<FormaDoRecorte>('retrato');
  readonly salvar = output<string>();
  readonly cancelar = output<void>();

  protected readonly ZOOM_MAXIMO = ZOOM_MAXIMO;
  protected readonly configuracao = computed(() => FORMAS[this.forma()]);
  /** O quadro na tela: a largura da forma (ou o que couber) e a altura pela proporção. */
  protected readonly quadroNaTela = computed<Quadro>(() => {
    const largura = Math.min(LARGURA_NA_TELA[this.forma()], Math.max(200, window.innerWidth - 80));
    return { largura, altura: Math.round(largura / this.configuracao().proporcao) };
  });
  protected readonly url = signal<string | null>(null);
  protected readonly recorte = signal<Recorte>({ x: 0, y: 0, zoom: 1 });
  protected readonly previa = signal<string | null>(null);
  private readonly natural = signal({ largura: 1, altura: 1 });
  protected readonly naTela = computed(() =>
    tamanhoNaTela(
      this.natural().largura,
      this.natural().altura,
      this.quadroNaTela(),
      this.recorte().zoom,
    ),
  );
  private readonly quadro = viewChild<ElementRef<HTMLElement>>('quadro');
  private imagem: HTMLImageElement | null = null;
  private quadroDaPrevia = 0;
  /** Ponteiros na tela (dois = pinça). */
  private readonly ponteiros = new Map<number, { x: number; y: number }>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      const u = this.url();
      if (u) URL.revokeObjectURL(u);
      cancelAnimationFrame(this.quadroDaPrevia);
    });
  }

  ngOnInit(): void {
    const url = URL.createObjectURL(this.arquivo());
    const img = new Image();
    img.onload = () => {
      this.imagem = img;
      this.natural.set({ largura: img.naturalWidth, altura: img.naturalHeight });
      this.recorte.set(recorteInicial(img.naturalWidth, img.naturalHeight, this.quadroNaTela()));
      this.url.set(url);
      this.atualizarPrevia();
    };
    img.src = url;
  }

  private mudar(r: Recorte): void {
    const { largura, altura } = this.natural();
    this.recorte.set(limitarRecorte(r, largura, altura, this.quadroNaTela()));
    this.atualizarPrevia();
  }

  private aproximarEm(zoom: number, ponto: { x: number; y: number }): void {
    const { largura, altura } = this.natural();
    this.recorte.set(aproximar(this.recorte(), zoom, ponto, largura, altura, this.quadroNaTela()));
    this.atualizarPrevia();
  }

  protected zoomPelaBarra(zoom: number): void {
    const q = this.quadroNaTela();
    this.aproximarEm(zoom, { x: q.largura / 2, y: q.altura / 2 });
  }

  /** Roda do mouse: aproxima em volta de onde o mouse está. */
  protected rodar(evento: WheelEvent): void {
    evento.preventDefault();
    const caixa = this.quadro()!.nativeElement.getBoundingClientRect();
    const zoom = this.recorte().zoom * (evento.deltaY < 0 ? 1.08 : 1 / 1.08);
    this.aproximarEm(zoom, { x: evento.clientX - caixa.left, y: evento.clientY - caixa.top });
  }

  /** Um dedo (ou o mouse) arrasta; dois dedos aproximam. */
  protected comecar(evento: PointerEvent): void {
    evento.preventDefault();
    const quadro = this.quadro()!.nativeElement;
    quadro.setPointerCapture(evento.pointerId);
    this.ponteiros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    let distancia = 0;
    const mover = (e: PointerEvent) => {
      const antes = this.ponteiros.get(e.pointerId);
      if (!antes) return;
      const agora = { x: e.clientX, y: e.clientY };
      if (this.ponteiros.size === 1) {
        const r = this.recorte();
        this.mudar({ ...r, x: r.x + agora.x - antes.x, y: r.y + agora.y - antes.y });
      }
      this.ponteiros.set(e.pointerId, agora);
      if (this.ponteiros.size === 2) {
        const [a, b] = [...this.ponteiros.values()];
        const nova = Math.hypot(a.x - b.x, a.y - b.y);
        if (distancia) {
          const caixa = quadro.getBoundingClientRect();
          this.aproximarEm(this.recorte().zoom * (nova / distancia), {
            x: (a.x + b.x) / 2 - caixa.left,
            y: (a.y + b.y) / 2 - caixa.top,
          });
        }
        distancia = nova;
      }
    };
    const soltar = (e: PointerEvent) => {
      this.ponteiros.delete(e.pointerId);
      if (this.ponteiros.size > 0) return;
      quadro.removeEventListener('pointermove', mover);
      quadro.removeEventListener('pointerup', soltar);
      quadro.removeEventListener('pointercancel', soltar);
    };
    if (this.ponteiros.size === 1) {
      quadro.addEventListener('pointermove', mover);
      quadro.addEventListener('pointerup', soltar);
      quadro.addEventListener('pointercancel', soltar);
    }
  }

  /** A prévia pequena é redesenhada no máximo uma vez por quadro da tela. */
  private atualizarPrevia(): void {
    cancelAnimationFrame(this.quadroDaPrevia);
    this.quadroDaPrevia = requestAnimationFrame(() =>
      this.previa.set(this.desenhar(240, 'image/jpeg', 0.8)),
    );
  }

  /** Desenha o que está no quadro numa imagem de `largura` px (a altura vem da proporção). */
  private desenhar(largura: number, tipo: string, qualidade: number): string {
    const img = this.imagem;
    if (!img) return '';
    const altura = Math.round(largura / this.configuracao().proporcao);
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const k = largura / this.quadroNaTela().largura;
    const r = this.recorte();
    const t = this.naTela();
    ctx.drawImage(img, r.x * k, r.y * k, t.largura * k, t.altura * k);
    return canvas.toDataURL(tipo, qualidade);
  }

  /** A imagem final no tamanho da forma; se passar do tamanho, menos qualidade e depois menos pixels. */
  protected gravar(): void {
    const largura = this.configuracao().final.largura;
    const tentativas: [number, number][] = [
      [largura, 0.85],
      [largura, 0.7],
      [Math.round(largura * 0.75), 0.7],
      [Math.round(largura / 2), 0.7],
    ];
    let dados = '';
    for (const [l, qualidade] of tentativas) {
      dados = this.desenhar(l, 'image/webp', qualidade);
      // Sem WebP, o navegador devolve PNG: aí vai JPEG, que todos fazem.
      if (!dados.startsWith('data:image/webp')) dados = this.desenhar(l, 'image/jpeg', qualidade);
      if (dados.length <= MAXIMO_GRAVADO) break;
    }
    this.salvar.emit(dados);
  }
}
