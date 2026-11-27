import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  SecurityContext,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

/**
 * Cores do editor. O valor gravado no HTML (`<font color="...">`) é só uma marca: o CSS troca cada uma
 * pela cor do tema (`_componentes.scss`), para o texto continuar legível no claro e no escuro.
 */
export const CORES_DO_TEXTO: readonly { nome: string; valor: string }[] = [
  { nome: 'Vermelho', valor: '#c0392b' },
  { nome: 'Laranja', valor: '#d35400' },
  { nome: 'Dourado', valor: '#b7950b' },
  { nome: 'Verde', valor: '#27ae60' },
  { nome: 'Azul', valor: '#2471a3' },
  { nome: 'Roxo', valor: '#8e44ad' },
];

/** Marca provisória do "cor original": pinta o trecho com ela e depois tira as marcas, deixando a cor do texto. */
const SEM_COR = '#010203';

type Estilo =
  'bold' | 'italic' | 'underline' | 'strikeThrough' | 'insertUnorderedList' | 'insertOrderedList';
type Bloco = 'h3' | 'blockquote';
const ESTILOS: readonly Estilo[] = [
  'bold',
  'italic',
  'underline',
  'strikeThrough',
  'insertUnorderedList',
  'insertOrderedList',
];

@Component({
  selector: 'app-editor-rico',
  template: `
    <div class="editor-rico">
      <div
        class="editor-barra"
        role="toolbar"
        aria-label="Formatação do texto"
        (mousedown)="$event.preventDefault()"
      >
        <div class="editor-grupo">
          <button
            type="button"
            [attr.aria-pressed]="ativo('bold')"
            (click)="comando('bold')"
            title="Negrito (Ctrl+B)"
            aria-label="Negrito"
          >
            <b>N</b>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="ativo('italic')"
            (click)="comando('italic')"
            title="Itálico (Ctrl+I)"
            aria-label="Itálico"
          >
            <i>I</i>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="ativo('underline')"
            (click)="comando('underline')"
            title="Sublinhado (Ctrl+U)"
            aria-label="Sublinhado"
          >
            <u>S</u>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="ativo('strikeThrough')"
            (click)="comando('strikeThrough')"
            title="Tachado"
            aria-label="Tachado"
          >
            <s>T</s>
          </button>
        </div>

        <div class="editor-grupo" role="group" aria-label="Cor do texto">
          @for (cor of cores; track cor.valor) {
            <button
              type="button"
              class="editor-cor"
              [attr.data-cor]="cor.valor"
              (click)="comando('foreColor', cor.valor)"
              [title]="cor.nome"
              [attr.aria-label]="'Cor ' + cor.nome"
            ></button>
          }
          <button
            type="button"
            class="editor-sem-cor"
            (click)="corOriginal()"
            title="Cor original (tira a cor do trecho selecionado)"
            aria-label="Voltar à cor original"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 19 12 5l5 14M8.8 14h6.4" />
              <path class="risco" d="M4 21 20 3" />
            </svg>
          </button>
        </div>

        <div class="editor-grupo">
          <button
            type="button"
            [attr.aria-pressed]="bloco() === 'h3'"
            (click)="alternarBloco('h3')"
            title="Título"
            aria-label="Título"
          >
            <span class="editor-t">T</span>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="bloco() === 'blockquote'"
            (click)="alternarBloco('blockquote')"
            title="Destaque (bloco com borda, para regras e observações)"
            aria-label="Destaque"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5v14M9.5 7.5h10M9.5 12h10M9.5 16.5h6" />
            </svg>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="ativo('insertUnorderedList')"
            (click)="comando('insertUnorderedList')"
            title="Lista"
            aria-label="Lista com marcadores"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4.5" cy="6" r="1.2" />
              <circle cx="4.5" cy="12" r="1.2" />
              <circle cx="4.5" cy="18" r="1.2" />
            </svg>
          </button>
          <button
            type="button"
            [attr.aria-pressed]="ativo('insertOrderedList')"
            (click)="comando('insertOrderedList')"
            title="Lista numerada"
            aria-label="Lista numerada"
          >
            <span class="editor-123">1.</span>
          </button>
        </div>

        <div class="editor-grupo">
          <button
            type="button"
            (click)="comando('removeFormat')"
            title="Limpar formatação do trecho (negrito, cor...)"
            aria-label="Limpar formatação"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5h11M10.5 5 8 19M14 14l6 6M20 14l-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <div
        #area
        class="editor-area texto-rico"
        contenteditable="true"
        role="textbox"
        aria-multiline="true"
        [attr.data-placeholder]="placeholder()"
        (input)="atualizar()"
        (paste)="colar($event)"
        (focus)="lerEstado()"
      ></div>
    </div>
  `,
})
export class EditorRico {
  readonly valor = model('');
  readonly placeholder = input('');

  protected readonly cores = CORES_DO_TEXTO;
  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>('area');
  /** O que está ligado onde está o cursor (para acender os botões). */
  private readonly estilos = signal<ReadonlySet<Estilo>>(new Set());
  protected readonly bloco = signal<Bloco | ''>('');

  constructor() {
    const sanitizador = inject(DomSanitizer);
    // O conteúdo entra uma vez só: reescrever a cada tecla tiraria o cursor do lugar.
    afterNextRender(() => {
      this.area().nativeElement.innerHTML =
        sanitizador.sanitize(SecurityContext.HTML, this.valor()) ?? '';
    });
    // Seleção mudando dentro do editor (setas, clique, arrastar): os botões acompanham.
    const aoMudarSelecao = () => {
      const area = this.area()?.nativeElement;
      const no = document.getSelection()?.anchorNode;
      if (area && no && area.contains(no)) this.lerEstado();
    };
    document.addEventListener('selectionchange', aoMudarSelecao);
    inject(DestroyRef).onDestroy(() =>
      document.removeEventListener('selectionchange', aoMudarSelecao),
    );
  }

  protected ativo(estilo: Estilo): boolean {
    return this.estilos().has(estilo);
  }

  protected lerEstado(): void {
    const ligados = new Set<Estilo>();
    for (const e of ESTILOS) {
      try {
        if (document.queryCommandState(e)) ligados.add(e);
      } catch {
        // Navegador sem suporte a algum estado: só não acende o botão.
      }
    }
    this.estilos.set(ligados);
    const bloco = String(document.queryCommandValue('formatBlock')).toLowerCase();
    this.bloco.set(bloco === 'h3' || bloco === 'blockquote' ? bloco : '');
  }

  protected atualizar(): void {
    const el = this.area().nativeElement;
    const vazio = el.textContent?.trim() === '' && !el.querySelector('img');
    this.valor.set(vazio ? '' : el.innerHTML);
  }

  protected comando(nome: string, argumento?: string): void {
    this.area().nativeElement.focus();
    // Atributos (<font color>, <b>) em vez de style="": o sanitizador do Angular remove style ao exibir.
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(nome, false, argumento);
    this.atualizar();
    this.lerEstado();
  }

  /** Volta o trecho à cor normal do texto: pinta com uma marca provisória e desembrulha as marcas. */
  protected corOriginal(): void {
    this.comando('foreColor', SEM_COR);
    const area = this.area().nativeElement;
    for (const font of Array.from(area.querySelectorAll(`font[color="${SEM_COR}" i]`))) {
      font.removeAttribute('color');
      // Sem outros atributos, a tag <font> não serve para nada: fica só o conteúdo.
      if (font.attributes.length === 0) font.replaceWith(...Array.from(font.childNodes));
    }
    this.atualizar();
  }

  /** Título e destaque ligam e desligam (voltando a parágrafo comum). */
  protected alternarBloco(bloco: Bloco): void {
    this.comando('formatBlock', this.bloco() === bloco ? 'div' : bloco);
  }

  /** Colar entra como texto puro: o HTML de outros sites traria estilos e classes estranhos à ficha. */
  protected colar(evento: ClipboardEvent): void {
    const texto = evento.clipboardData?.getData('text/plain');
    if (texto === undefined) return;
    evento.preventDefault();
    document.execCommand('insertText', false, texto);
    this.atualizar();
  }
}
