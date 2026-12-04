import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { Inimigo } from '../modelos/inimigo';
import { novoId } from '../modelos/personagem';
import { modificador } from '../regras/calculos';
import { rolarD20 } from '../regras/dados';
import { EntradaDeIniciativa, ordenarIniciativa, valorDigitado } from '../regras/iniciativa';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';
import { Cancelar, NuvemService } from '../servicos/nuvem.service';

export interface NaIniciativa {
  id: string;
  nome: string;
}

const CHAVE_ABERTA = 'fichas.iniciativaAberta';

/**
 * A iniciativa da mesa, no alto do chat: uma faixa com a ordem do combate, à vista de todos, que abre para editar.
 * Cada um preenche a linha da própria ficha (rolar pelo site já preenche); o mestre edita todas, põe inimigos (da
 * lista dele ou só pelo nome), rola o d20 deles e limpa tudo para o próximo combate.
 */
@Component({
  selector: 'app-iniciativa',
  host: { class: 'iniciativa' },
  template: `
    <div class="iniciativa-topo">
      <button
        type="button"
        class="iniciativa-titulo"
        [attr.aria-expanded]="aberta()"
        (click)="alternar()"
        title="Abrir a iniciativa"
      >
        Iniciativa
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      @if (!aberta()) {
        <ol class="iniciativa-faixa" aria-label="Ordem do combate">
          @for (l of comValor(); track l.id) {
            <li [class.inimigo]="l.tipo === 'inimigo'">
              <b>{{ l.valor }}</b> {{ l.nome }}
            </li>
          } @empty {
            <li class="iniciativa-vazia">ninguém rolou ainda</li>
          }
        </ol>
      }
    </div>
    @if (aberta()) {
      <ol class="iniciativa-lista">
        @for (l of linhas(); track l.id; let i = $index) {
          <li [class.inimigo]="l.tipo === 'inimigo'">
            <span class="iniciativa-pos">{{ l.valor === null ? '' : i + 1 }}</span>
            <span class="iniciativa-nome">{{ l.nome }}</span>
            @if (podeEditar(l)) {
              <input
                class="iniciativa-valor"
                inputmode="numeric"
                [value]="l.valor ?? ''"
                (change)="definir(l, $any($event.target).value)"
                [attr.aria-label]="'Iniciativa de ' + l.nome"
              />
            } @else {
              <span class="iniciativa-valor">{{ l.valor ?? '—' }}</span>
            }
            @if (mestre() && l.tipo === 'inimigo') {
              <button
                type="button"
                class="botao-icone"
                (click)="tirar(l)"
                [attr.aria-label]="'Tirar ' + l.nome + ' da iniciativa'"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            }
          </li>
        }
      </ol>
      @if (mestre()) {
        <form class="iniciativa-novo" (submit)="$event.preventDefault(); adicionar(nome, bonus)">
          <input
            #nome
            list="iniciativa-inimigos"
            placeholder="Inimigo"
            aria-label="Nome do inimigo"
            maxlength="60"
            (input)="sugerirBonus(nome.value, bonus)"
          />
          <datalist id="iniciativa-inimigos">
            @for (i of inimigos(); track i.id) {
              <option [value]="i.nome"></option>
            }
          </datalist>
          <input
            #bonus
            class="iniciativa-bonus"
            inputmode="numeric"
            placeholder="+0"
            aria-label="Bônus de iniciativa do inimigo"
          />
          <button type="submit" class="botao">Rolar</button>
        </form>
        <button type="button" class="botao-texto iniciativa-limpar" (click)="limpar()">
          Limpar para o próximo combate
        </button>
      }
    }
  `,
})
export class Iniciativa {
  readonly mesa = input.required<string>();
  readonly mestre = input(false);
  /** As fichas da mesa (aparecem mesmo antes de rolar). */
  readonly participantes = input<readonly NaIniciativa[]>([]);
  /** As fichas de quem está vendo: só essas linhas ele edita (o mestre edita todas). */
  readonly editaveis = input<ReadonlySet<string>>(new Set());
  /** Os inimigos do mestre, para pôr na iniciativa com o bônus de Destreza deles. */
  readonly inimigos = input<readonly Inimigo[]>([]);

  private readonly nuvem = inject(NuvemService);
  protected readonly aberta = signal(lerLocal<boolean>(CHAVE_ABERTA) === true);
  private readonly entradas = signal<EntradaDeIniciativa[]>([]);
  private parar: Cancelar | undefined;

  /** Todas as linhas: as entradas e as fichas que ainda não rolaram, na ordem do combate. */
  protected readonly linhas = computed(() => {
    const entradas = this.entradas();
    const porId = new Map(entradas.map((e) => [e.id, e]));
    const linhas = entradas.map((e) => {
      const p = this.participantes().find((x) => x.id === e.id);
      return p ? { ...e, nome: p.nome } : e;
    });
    for (const p of this.participantes()) {
      if (!porId.has(p.id))
        linhas.push({ id: p.id, nome: p.nome, valor: null, tipo: 'ficha', quando: 0 });
    }
    return ordenarIniciativa(linhas);
  });
  protected readonly comValor = computed(() => this.linhas().filter((l) => l.valor !== null));

  constructor() {
    effect(() => {
      const mesa = this.mesa();
      this.parar?.();
      this.parar = this.nuvem.observarIniciativa(mesa, (lista) => this.entradas.set(lista));
    });
    inject(DestroyRef).onDestroy(() => this.parar?.());
  }

  protected alternar(): void {
    this.aberta.update((a) => !a);
    gravarLocal(CHAVE_ABERTA, this.aberta());
  }

  protected podeEditar(l: EntradaDeIniciativa): boolean {
    return this.mestre() || (l.tipo === 'ficha' && this.editaveis().has(l.id));
  }

  protected definir(l: EntradaDeIniciativa, texto: string): void {
    this.nuvem.gravarIniciativa(this.mesa(), l.id, l.nome, valorDigitado(texto), l.tipo);
  }

  protected tirar(l: EntradaDeIniciativa): void {
    this.nuvem.apagarIniciativa(this.mesa(), [l.id]);
  }

  /** Escolhendo um inimigo da lista, o bônus vem da Destreza dele. */
  protected sugerirBonus(nome: string, bonus: HTMLInputElement): void {
    const i = this.inimigos().find((x) => x.nome === nome);
    if (i) bonus.value = String(modificador(i.atributos.des));
  }

  /** Rola o d20 do inimigo e o põe na ordem (um inimigo da lista usa o id dele: rolar de novo troca o valor). */
  protected adicionar(nome: HTMLInputElement, bonus: HTMLInputElement): void {
    const texto = nome.value.trim();
    if (!texto) return;
    const daLista = this.inimigos().find((x) => x.nome === texto);
    const b = Number.parseInt(bonus.value.replace('+', ''), 10);
    const total = rolarD20(Number.isFinite(b) ? b : 0, 'normal').total;
    this.nuvem.gravarIniciativa(this.mesa(), daLista?.id ?? novoId(), texto, total, 'inimigo');
    nome.value = '';
    bonus.value = '';
  }

  protected limpar(): void {
    this.nuvem.apagarIniciativa(
      this.mesa(),
      this.entradas().map((e) => e.id),
    );
  }
}
