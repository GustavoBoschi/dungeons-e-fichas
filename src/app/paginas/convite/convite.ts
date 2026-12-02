import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { Personagem } from '../../modelos/personagem';
import { caDoPersonagem } from '../../regras/calculos';
import { inicialDoNome, racaEClasse } from '../../regras/retrato';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota } from '../../servicos/nuvem.service';

/**
 * Convite para uma mesa (`#/convite/<id da mesa>`): o mestre manda o link, e o jogador escolhe aqui qual dos seus
 * personagens entra (ou cria um novo). A ficha entra na mesa e abre, já com as câmeras da mesa à mão.
 */
@Component({
  selector: 'app-convite',
  imports: [RouterLink, Casca],
  template: `
    <app-casca>
      <div class="convite">
        @if (mesa() === undefined) {
          <p class="lista-sub">Abrindo o convite…</p>
        } @else if (mesa() === null) {
          <h1>Convite inválido</h1>
          <p class="lista-sub">
            Esta mesa não existe mais, ou o link veio incompleto. Peça outro ao mestre.
          </p>
          <a class="botao" routerLink="/">Ir para o início</a>
        } @else if (souMestre()) {
          <span class="convite-rotulo">convite para a mesa</span>
          <h1>{{ mesa()!.nome || 'Mesa sem nome' }}</h1>
          <p class="lista-sub">
            Você é o mestre desta mesa. Mande este link para os jogadores: cada um escolhe o
            personagem e entra.
          </p>
          <a class="botao principal" [routerLink]="['/mestre/mesa', mesa()!.id]">Abrir a mesa</a>
        } @else {
          <span class="convite-rotulo">convite para a mesa</span>
          <h1>{{ mesa()!.nome || 'Mesa sem nome' }}</h1>
          <p class="lista-sub">Escolha o personagem que vai jogar nesta mesa.</p>

          <ul class="fichas-grade convite-fichas" role="radiogroup" aria-label="Personagens">
            @for (p of fichas.fichas(); track p.id) {
              <li>
                <button
                  type="button"
                  role="radio"
                  class="retrato-cartao ficha-cartao convite-ficha"
                  [attr.aria-checked]="escolhida() === p.id"
                  (click)="escolhida.set(p.id)"
                >
                  <span class="retrato-quadro">
                    @if (p.detalhes.aparenciaImagem) {
                      <img [src]="p.detalhes.aparenciaImagem" alt="" />
                    } @else {
                      <span class="retrato-letra" aria-hidden="true">{{ inicial(p.nome) }}</span>
                    }
                  </span>
                  <span class="retrato-nome">{{ p.nome || 'Sem nome' }}</span>
                  <span class="ficha-quem">{{ racaEClasse(p) || 'Ficha em branco' }}</span>
                  <span class="ficha-numeros">
                    <span
                      ><small>nível</small><b>{{ p.nivel || '—' }}</b></span
                    >
                    <span
                      ><small>CA</small><b>{{ caDoPersonagem(p) }}</b></span
                    >
                    <span
                      ><small>PV</small
                      ><b>{{ p.pvMax ? (p.pvAtual ?? p.pvMax) + '/' + p.pvMax : '—' }}</b></span
                    >
                  </span>
                  <span class="convite-situacao">
                    @if (naMesa(p)) {
                      já está nesta mesa
                    } @else if (outraMesa(p); as outra) {
                      sai da {{ outra }}
                    } @else {
                      &nbsp;
                    }
                  </span>
                </button>
              </li>
            }
            <li>
              <button type="button" class="convite-nova" (click)="entrarComFichaNova()">
                + Criar um personagem novo para esta mesa
              </button>
            </li>
          </ul>

          <div class="convite-pe">
            @if (escolhidaFicha(); as p) {
              @if (naMesa(p)) {
                <a class="botao principal" [routerLink]="['/ficha', p.id]">Abrir a ficha</a>
              } @else {
                <button type="button" class="botao principal" (click)="entrar(p)">
                  Entrar na mesa com {{ p.nome || 'esta ficha' }}
                </button>
              }
            } @else {
              <span class="lista-sub">Escolha um personagem acima.</span>
            }
          </div>
        }
      </div>
    </app-casca>
  `,
})
export class ConvitePagina {
  /** Vem da rota `convite/:id`. */
  readonly id = input.required<string>();

  protected readonly fichas = inject(FichasService);
  private readonly mesas = inject(MesasService);
  private readonly router = inject(Router);
  protected readonly inicial = inicialDoNome;
  protected readonly racaEClasse = racaEClasse;
  protected readonly caDoPersonagem = caDoPersonagem;

  /** undefined = carregando; null = não existe. */
  protected readonly mesa = signal<MesaRemota | null | undefined>(undefined);
  protected readonly escolhida = signal('');
  protected readonly escolhidaFicha = computed(() => this.fichas.obter(this.escolhida()) ?? null);
  /** A mesa é desta conta (quem abriu o próprio convite). */
  protected readonly souMestre = computed(
    () =>
      this.mesas.minhas().has(this.id()) || this.mesas.conhecidas().some((m) => m.id === this.id()),
  );
  private parar: Cancelar | undefined;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.parar?.();
        this.mesa.set(undefined);
        this.parar = this.mesas.observar(id, (m) => this.mesa.set(m));
      });
    });
    // Começa com a única ficha, quando há uma só.
    effect(() => {
      const lista = this.fichas.fichas();
      if (lista.length === 1 && !untracked(() => this.escolhida())) this.escolhida.set(lista[0].id);
    });
    inject(DestroyRef).onDestroy(() => this.parar?.());
  }

  protected naMesa(p: Personagem): boolean {
    return this.fichas.mesaDe()[p.id] === this.id() || !!this.mesa()?.fichas.includes(p.id);
  }

  /** O nome da outra mesa em que a ficha está (ela sai de lá ao entrar nesta); '' = nenhuma. */
  protected outraMesa(p: Personagem): string {
    const outra = this.fichas.mesaDe()[p.id];
    if (!outra || outra === this.id()) return '';
    return this.mesas.daPessoa().find((m) => m.id === outra)?.nome || 'outra mesa';
  }

  protected entrar(p: Personagem): void {
    this.mesas.entrarComFicha(this.id(), p.id, this.fichas.mesaDe()[p.id] ?? null);
    this.router.navigate(['/ficha', p.id]);
  }

  protected entrarComFichaNova(): void {
    const p = this.fichas.criar();
    this.mesas.entrarComFicha(this.id(), p.id, null);
    this.router.navigate(['/ficha', p.id]);
  }
}
