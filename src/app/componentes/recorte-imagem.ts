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
  Recorte,
  recorteInicial,
  tamanhoNaTela,
  ZOOM_MAXIMO,
} from '../regras/recorte';
import { Modal } from './modal';

/** O lado do quadro do recorte na tela (px); no celular, o que couber. */
const LADO = 300;
/** O retrato gravado: quadrado, em WebP (ou JPEG, se o navegador não gerar WebP). */
const LADO_FINAL = 512;
/** Acima disto a imagem reduzida é refeita com menos qualidade (o retrato vai dentro da ficha, no banco). */
const MAXIMO_GRAVADO = 160_000;

/**
 * O recorte do retrato: a imagem escolhida aparece num quadro, a pessoa arrasta e aproxima (roda do mouse, pinça ou
 * a barra), vê como fica no círculo e no cartão, e o que sai é um quadrado de 512 px já reduzido, como `data:`.
 */
@Component({
  selector: 'app-recorte-imagem',
  imports: [Modal],
  template: `
    <app-modal titulo="Recortar o retrato" (fechar)="cancelar.emit()">
      <div class="recorte">
        <div
          class="recorte-quadro"
          #quadro
          [style.--lado.px]="lado"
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
          <span class="recorte-circulo" aria-hidden="true"></span>
        </div>
        <div class="recorte-lado">
          <span class="recorte-titulo">Como fica</span>
          <div class="recorte-previas">
            @if (previa(); as p) {
              <img class="previa-circulo" [src]="p" alt="Prévia no círculo do cabeçalho" />
              <img class="previa-cartao" [src]="p" alt="Prévia no cartão do personagem" />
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
  readonly salvar = output<string>();
  readonly cancelar = output<void>();

  protected readonly lado = Math.min(LADO, Math.max(200, window.innerWidth - 80));
  protected readonly ZOOM_MAXIMO = ZOOM_MAXIMO;
  protected readonly url = signal<string | null>(null);
  protected readonly recorte = signal<Recorte>({ x: 0, y: 0, zoom: 1 });
  protected readonly previa = signal<string | null>(null);
  private readonly natural = signal({ largura: 1, altura: 1 });
  protected readonly naTela = computed(() =>
    tamanhoNaTela(this.natural().largura, this.natural().altura, this.lado, this.recorte().zoom),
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
      this.recorte.set(recorteInicial(img.naturalWidth, img.naturalHeight, this.lado));
      this.url.set(url);
      this.atualizarPrevia();
    };
    img.src = url;
  }

  private mudar(r: Recorte): void {
    const { largura, altura } = this.natural();
    this.recorte.set(limitarRecorte(r, largura, altura, this.lado));
    this.atualizarPrevia();
  }

  protected zoomPelaBarra(zoom: number): void {
    const { largura, altura } = this.natural();
    const meio = { x: this.lado / 2, y: this.lado / 2 };
    this.recorte.set(aproximar(this.recorte(), zoom, meio, largura, altura, this.lado));
    this.atualizarPrevia();
  }

  /** Roda do mouse: aproxima em volta de onde o mouse está. */
  protected rodar(evento: WheelEvent): void {
    evento.preventDefault();
    const caixa = this.quadro()!.nativeElement.getBoundingClientRect();
    const { largura, altura } = this.natural();
    const zoom = this.recorte().zoom * (evento.deltaY < 0 ? 1.08 : 1 / 1.08);
    const ponto = { x: evento.clientX - caixa.left, y: evento.clientY - caixa.top };
    this.recorte.set(aproximar(this.recorte(), zoom, ponto, largura, altura, this.lado));
    this.atualizarPrevia();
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
          const meio = { x: (a.x + b.x) / 2 - caixa.left, y: (a.y + b.y) / 2 - caixa.top };
          const { largura, altura } = this.natural();
          const zoom = this.recorte().zoom * (nova / distancia);
          this.recorte.set(aproximar(this.recorte(), zoom, meio, largura, altura, this.lado));
          this.atualizarPrevia();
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
      this.previa.set(this.desenhar(160, 'image/jpeg', 0.8)),
    );
  }

  /** Desenha o que está no quadro num quadrado de `lado` px. */
  private desenhar(lado: number, tipo: string, qualidade: number): string {
    const img = this.imagem;
    if (!img) return '';
    const canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const k = lado / this.lado;
    const r = this.recorte();
    const t = this.naTela();
    ctx.drawImage(img, r.x * k, r.y * k, t.largura * k, t.altura * k);
    return canvas.toDataURL(tipo, qualidade);
  }

  /** O retrato final: 512 px em WebP; se passar do tamanho, menos qualidade e depois menos pixels. */
  protected gravar(): void {
    const tentativas: [number, number][] = [
      [LADO_FINAL, 0.85],
      [LADO_FINAL, 0.7],
      [384, 0.7],
      [256, 0.7],
    ];
    let dados = '';
    for (const [lado, qualidade] of tentativas) {
      dados = this.desenhar(lado, 'image/webp', qualidade);
      // Sem WebP, o navegador devolve PNG: aí vai JPEG, que todos fazem.
      if (!dados.startsWith('data:image/webp'))
        dados = this.desenhar(lado, 'image/jpeg', qualidade);
      if (dados.length <= MAXIMO_GRAVADO) break;
    }
    this.salvar.emit(dados);
  }
}
