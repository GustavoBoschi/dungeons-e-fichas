import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { Personagem } from '../../modelos/personagem';
import { idDaMesaNoTexto, linkDoConvite } from '../../regras/links';
import { inicialDoNome } from '../../regras/retrato';
import { FichasService } from '../../servicos/fichas.service';
import { MesaDaPessoa, MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota, NuvemService } from '../../servicos/nuvem.service';

/** As cores das capas das mesas (ids de CORES_DAS_ROLAGENS); cada mesa tira a sua do id, sempre a mesma. */
const CORES_DAS_MESAS = [
  'carmim',
  'ambar',
  'esmeralda',
  'celeste',
  'violeta',
  'turquesa',
  'laranja',
  'magenta',
];

function corDoId(id: string): string {
  let soma = 0;
  for (const c of id) soma = (soma * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_DAS_MESAS[soma % CORES_DAS_MESAS.length];
}

/**
 * As mesas da pessoa em cartões: a capa na cor da mesa, o papel (mestre ou jogador) e os personagens que estão
 * nela. O primeiro cartão cria uma mesa nova; abrir pelo link fica no alto. Cada cartão ouve a mesa e as fichas dela
 * enquanto a página está aberta (são poucas).
 */
@Component({
  selector: 'app-mesas',
  imports: [RouterLink, Casca],
  template: `
    <app-casca>
      <div class="lista-pagina mesas-pagina">
        <header class="mesas-topo">
          <div>
            <h1>Mesas</h1>
            <p class="lista-sub">
              Conduza uma mesa ou entre numa pelo convite do mestre. Todo mundo vê a mesa ao vivo:
              vida, rolagens e câmeras.
            </p>
          </div>
          @if (nuvem.ativa) {
            <button
              type="button"
              class="botao-texto"
              [attr.aria-expanded]="abrindoLink()"
              (click)="abrindoLink.set(!abrindoLink())"
            >
              Abrir pelo link
            </button>
          }
        </header>

        @if (!nuvem.ativa) {
          <div class="aviso-nuvem" role="note">
            <strong>As mesas precisam do banco online.</strong>
            Sem ele, cada ficha só existe no navegador de quem a criou.
          </div>
        } @else {
          @if (abrindoLink()) {
            <form class="mesas-link" (submit)="$event.preventDefault(); abrir(link)">
              <input
                #link
                class="campo-linha"
                placeholder="Cole o link de uma mesa ou de um convite"
                aria-label="Link de uma mesa existente"
                (input)="erro.set('')"
              />
              <button type="submit" class="botao">Abrir</button>
            </form>
            @if (erro()) {
              <p class="lista-erro" role="alert">{{ erro() }}</p>
            }
          }

          <ul class="mesas-grade">
            <!-- O primeiro cartão cria a mesa: o nome e pronto (o convite vem depois, de dentro dela). -->
            <li class="mesa-cartao mesa-nova">
              <form (submit)="$event.preventDefault(); criar(nome)">
                <span class="mesa-nova-sinal" aria-hidden="true">+</span>
                <h2>Nova mesa</h2>
                <p>Dê um nome; depois é só mandar o convite para os jogadores.</p>
                <input
                  #nome
                  class="campo-linha"
                  placeholder="Nome da mesa"
                  aria-label="Nome da nova mesa"
                  maxlength="80"
                />
                <button type="submit" class="botao principal">Criar mesa</button>
              </form>
            </li>

            @for (m of mesas.daPessoa(); track m.id) {
              @let gente = personagensDa(m.id);
              <li class="mesa-cartao" [style.--cor-mesa]="corDaMesa(m.id)">
                @let destino = m.papel === 'mestre' ? ['/mesa', m.id, 'painel'] : ['/mesa', m.id];
                <a class="mesa-capa" [routerLink]="destino" tabindex="-1" aria-hidden="true">
                  @if (imagemDa(m.id); as img) {
                    <img class="mesa-capa-img" [src]="img" alt="" />
                  } @else {
                    <span class="mesa-capa-letra">{{ inicial(m.nome || 'Mesa') }}</span>
                  }
                  <span
                    class="papel"
                    [class.mestre]="m.papel === 'mestre'"
                    [class.jogador]="m.papel === 'jogador'"
                  >
                    {{ m.papel }}
                  </span>
                </a>
                <div class="mesa-corpo">
                  <a class="mesa-cartao-nome" [routerLink]="destino">{{
                    m.nome || 'Mesa sem nome'
                  }}</a>
                  <p class="mesa-linha">
                    @if (m.papel === 'jogador') {
                      Você joga com {{ m.ficha!.nome }}
                    } @else if (gente.length) {
                      {{ gente.length }} {{ gente.length === 1 ? 'personagem' : 'personagens' }}
                    } @else {
                      Ninguém ainda: mande o convite.
                    }
                  </p>
                  @if (gente.length) {
                    <ul class="mesa-gente" aria-label="Personagens na mesa">
                      @for (p of gente; track p.id) {
                        <li [style.--cor-item]="corDoPersonagem(p)" [title]="p.nome || 'Sem nome'">
                          {{ inicial(p.nome || '?') }}
                        </li>
                      }
                    </ul>
                  }
                </div>

                <div class="mesa-pe">
                  @if (confirmando() === m.id) {
                    <span class="aviso-excluir">{{ textoDaConfirmacao(m) }}</span>
                    <button type="button" class="botao perigo" (click)="confirmarSaida(m)">
                      {{ mesas.minhas().has(m.id) ? 'Excluir' : 'Tirar' }}
                    </button>
                    <button type="button" class="botao-texto" (click)="confirmando.set(null)">
                      Cancelar
                    </button>
                  } @else {
                    <a class="botao principal" [routerLink]="destino">Abrir mesa</a>
                    @if (mesas.minhas().has(m.id)) {
                      <button type="button" class="botao" (click)="copiarConvite(m.id)">
                        {{ conviteCopiado() === m.id ? 'Link copiado' : 'Convidar' }}
                      </button>
                    }
                    @if (m.papel === 'mestre') {
                      <button
                        type="button"
                        class="botao-icone mesa-tirar"
                        (click)="confirmando.set(m.id)"
                        [title]="mesas.minhas().has(m.id) ? 'Excluir a mesa' : 'Tirar da lista'"
                        [attr.aria-label]="
                          mesas.minhas().has(m.id)
                            ? 'Excluir a mesa ' + m.nome
                            : 'Tirar ' + m.nome + ' da lista'
                        "
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                        </svg>
                      </button>
                    }
                  }
                </div>
                @if (conviteManual() === m.id) {
                  <input
                    class="campo-linha mesa-convite-manual"
                    readonly
                    [value]="linkDoConvite(m.id)"
                    aria-label="Link do convite (copie à mão)"
                    (focus)="$any($event.target).select()"
                  />
                }
              </li>
            }
          </ul>
        }
      </div>
    </app-casca>
  `,
})
export class MesasPagina {
  protected readonly nuvem = inject(NuvemService);
  protected readonly mesas = inject(MesasService);
  private readonly fichasService = inject(FichasService);
  private readonly router = inject(Router);
  protected readonly erro = signal('');
  protected readonly confirmando = signal<string | null>(null);
  protected readonly abrindoLink = signal(false);
  protected readonly conviteCopiado = signal<string | null>(null);
  protected readonly conviteManual = signal<string | null>(null);
  protected readonly linkDoConvite = linkDoConvite;

  /** O que se sabe de cada mesa (as fichas dela) e de cada ficha que está numa delas. */
  private readonly dasMesas = signal<Record<string, MesaRemota | null>>({});
  private readonly personagens = signal<Record<string, Personagem | null>>({});
  private readonly ouvindoMesas = new Map<string, Cancelar>();
  private readonly ouvindoFichas = new Map<string, Cancelar>();

  constructor() {
    // Uma escuta por mesa da lista e uma por ficha que está nelas; o que sai da lista para de ser ouvido.
    effect(() => {
      const ids = new Set(this.mesas.daPessoa().map((m) => m.id));
      sincronizar(this.ouvindoMesas, ids, (id) =>
        this.mesas.observar(id, (m) => this.dasMesas.update((d) => ({ ...d, [id]: m }))),
      );
    });
    effect(() => {
      const mesas = this.dasMesas();
      const ids = new Set(Object.values(mesas).flatMap((m) => m?.fichas ?? []));
      sincronizar(this.ouvindoFichas, ids, (id) => {
        const local = this.fichasService.obter(id);
        if (local) this.personagens.update((p) => ({ ...p, [id]: local }));
        return this.fichasService.observar(id, (r) =>
          this.personagens.update((p) => ({ ...p, [id]: r?.personagem ?? null })),
        );
      });
    });
    inject(DestroyRef).onDestroy(() => {
      for (const parar of [...this.ouvindoMesas.values(), ...this.ouvindoFichas.values()]) parar();
    });
  }

  protected personagensDa(mesaId: string): Personagem[] {
    const ids = this.dasMesas()[mesaId]?.fichas ?? [];
    const todos = this.personagens();
    return ids.map((id) => todos[id]).filter((p): p is Personagem => !!p);
  }

  /** A capa que o mestre pôs na mesa ('' = a letra). */
  protected imagemDa(mesaId: string): string {
    return this.dasMesas()[mesaId]?.imagem ?? '';
  }

  protected corDaMesa(id: string): string {
    return corEscolhida(corDoId(id), '--destaque');
  }

  protected corDoPersonagem(p: Personagem): string {
    return corEscolhida(p.corRolagens, '--tinta-suave');
  }

  protected inicial(nome: string): string {
    return inicialDoNome(nome);
  }

  protected textoDaConfirmacao(m: MesaDaPessoa): string {
    return this.mesas.minhas().has(m.id)
      ? 'Excluir a mesa? As fichas dos jogadores continuam.'
      : 'Tirar da lista? A mesa continua abrindo pelo link.';
  }

  protected confirmarSaida(m: MesaDaPessoa): void {
    if (this.mesas.minhas().has(m.id)) this.mesas.excluir(m.id);
    else this.mesas.esquecer(m.id);
    this.confirmando.set(null);
  }

  protected criar(campo: HTMLInputElement): void {
    const id = this.mesas.criar(campo.value.trim() || 'Mesa sem nome');
    this.router.navigate(['/mesa', id, 'painel']);
  }

  protected abrir(campo: HTMLInputElement): void {
    const id = idDaMesaNoTexto(campo.value);
    if (!id) {
      this.erro.set('Isso não parece o link de uma mesa nem de um convite.');
      return;
    }
    this.router.navigate(['/mesa', id]);
  }

  protected async copiarConvite(mesaId: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(linkDoConvite(mesaId));
      this.conviteCopiado.set(mesaId);
      setTimeout(() => this.conviteCopiado.set(null), 2000);
    } catch {
      this.conviteManual.set(mesaId);
    }
  }
}

/** Liga uma escuta para cada id novo e desliga as dos que saíram. */
function sincronizar(
  ouvindo: Map<string, Cancelar>,
  ids: ReadonlySet<string>,
  ouvir: (id: string) => Cancelar,
): void {
  for (const [id, parar] of [...ouvindo]) {
    if (ids.has(id)) continue;
    parar();
    ouvindo.delete(id);
  }
  for (const id of ids) if (!ouvindo.has(id)) ouvindo.set(id, ouvir(id));
}
