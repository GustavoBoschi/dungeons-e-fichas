import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { RecorteImagem } from '../../componentes/recorte-imagem';
import { inimigoVazio, Inimigo } from '../../modelos/inimigo';
import { Personagem } from '../../modelos/personagem';
import { problemaDoArquivo } from '../../regras/arquivo-de-imagem';
import { duplicarInimigo } from '../../regras/inimigos';
import { linkDoConvite } from '../../regras/links';
import { inicialDoNome, linhaDoPersonagem, porcentagemDaVida } from '../../regras/retrato';
import { ContaService } from '../../servicos/conta.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota, NuvemService } from '../../servicos/nuvem.service';

/**
 * O painel do mestre de uma mesa (a primeira página ao criá-la): a capa, convidar, ir para a mesa onde os jogadores
 * estão, os personagens da mesa e os inimigos que o mestre prepara (só ele os vê).
 */
@Component({
  selector: 'app-painel-mesa',
  imports: [Casca, RouterLink, RecorteImagem],
  template: `
    <app-casca>
      <div class="painel-mesa">
        @if (mesa(); as m) {
          @if (!souMestre()) {
            <p class="inimigo-vazio">
              Este é o painel do mestre. <a [routerLink]="['/mesa', m.id]">Ir para a mesa</a>
            </p>
          } @else {
            <header class="painel-capa">
              <label class="painel-capa-imagem" title="Trocar a capa da mesa">
                @if (m.imagem) {
                  <img [src]="m.imagem" alt="" />
                } @else {
                  <span class="painel-capa-letra" aria-hidden="true">{{
                    inicial(m.nome || 'Mesa')
                  }}</span>
                }
                <span class="painel-capa-trocar">{{
                  m.imagem ? 'Trocar a capa' : 'Pôr uma capa'
                }}</span>
                <input
                  type="file"
                  class="sr"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  (change)="escolherArquivo($any($event.target))"
                />
              </label>
              <div class="painel-titulo">
                <div>
                  <span class="papel mestre">mestre</span>
                  <h1>{{ m.nome || 'Mesa sem nome' }}</h1>
                  <p class="lista-sub">
                    Prepare os inimigos aqui (só você os vê) e vá para a mesa quando a sessão
                    começar.
                  </p>
                </div>
                <div class="painel-acoes">
                  <button type="button" class="botao" (click)="convidar(m.id)">
                    {{ conviteCopiado() ? 'Link copiado' : 'Convidar jogadores' }}
                  </button>
                  @if (m.imagem) {
                    <button type="button" class="botao-texto" (click)="tirarCapa(m.id)">
                      Tirar a capa
                    </button>
                  }
                  <a class="botao principal painel-ir" [routerLink]="['/mesa', m.id]"
                    >Ir para a mesa</a
                  >
                </div>
              </div>
              @if (avisoDaImagem()) {
                <p class="lista-erro" role="alert">{{ avisoDaImagem() }}</p>
              }
              @if (conviteManual()) {
                <input
                  class="campo-linha"
                  readonly
                  [value]="linkDoConvite(m.id)"
                  aria-label="Link do convite (copie à mão)"
                  (focus)="$any($event.target).select()"
                />
              }
            </header>

            <section>
              <div class="inicio-sec">
                <h2>Personagens na mesa</h2>
              </div>
              @if (personagens().length) {
                <ul class="painel-cartoes">
                  @for (p of personagens(); track p.id) {
                    <li>
                      <a
                        class="painel-cartao"
                        [routerLink]="['/ficha', p.id]"
                        [queryParams]="{ mesa: m.id }"
                      >
                        <span class="painel-cartao-retrato">
                          @if (p.detalhes.aparenciaImagem) {
                            <img [src]="p.detalhes.aparenciaImagem" alt="" />
                          } @else {
                            {{ inicial(p.nome || '?') }}
                          }
                        </span>
                        <b>{{ p.nome || 'Sem nome' }}</b>
                        <small>{{ linha(p) || 'Sem raça e classe' }}</small>
                        <span class="painel-cartao-vida">
                          <span [style.width.%]="vida(p) ?? 0"></span>
                        </span>
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <p class="inicio-vazio">Ninguém ainda: mande o convite para os jogadores.</p>
              }
            </section>

            <section>
              <div class="inicio-sec">
                <h2>Inimigos</h2>
                <small class="lista-sub">só você vê</small>
              </div>
              <ul class="painel-cartoes">
                <li class="painel-novo">
                  <form (submit)="$event.preventDefault(); criarInimigo(nome)">
                    <span class="mesa-nova-sinal" aria-hidden="true">+</span>
                    <b>Novo inimigo</b>
                    <input
                      #nome
                      class="campo-linha"
                      placeholder="Nome do inimigo"
                      aria-label="Nome do novo inimigo"
                      maxlength="80"
                    />
                    <button type="submit" class="botao principal">Criar inimigo</button>
                  </form>
                </li>
                @for (i of inimigos(); track i.id) {
                  <li>
                    <div class="painel-cartao painel-inimigo">
                      <a
                        class="painel-cartao-abrir"
                        [routerLink]="['/mesa', m.id, 'inimigo', i.id]"
                        [attr.aria-label]="'Abrir ' + (i.nome || 'o inimigo')"
                      ></a>
                      <span class="painel-cartao-retrato">
                        @if (i.imagem) {
                          <img [src]="i.imagem" alt="" />
                        } @else {
                          {{ inicial(i.nome || '?') }}
                        }
                      </span>
                      <b>{{ i.nome || 'Sem nome' }}</b>
                      <small
                        >ND {{ i.nd }} · CA {{ i.ca ?? '—' }} · Vida
                        {{ i.pvAtual ?? i.pvMax ?? '—' }}</small
                      >
                      <span class="painel-inimigo-acoes">
                        <button type="button" class="botao-texto" (click)="duplicar(i)">
                          Duplicar
                        </button>
                        @if (confirmando() === i.id) {
                          <button type="button" class="botao perigo" (click)="excluir(i)">
                            Excluir
                          </button>
                          <button type="button" class="botao-texto" (click)="confirmando.set(null)">
                            Cancelar
                          </button>
                        } @else {
                          <button type="button" class="botao-texto" (click)="confirmando.set(i.id)">
                            Excluir
                          </button>
                        }
                      </span>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }
        } @else if (mesa() === null) {
          <p class="inimigo-vazio">Esta mesa não existe ou o link está incompleto.</p>
        } @else {
          <p class="inimigo-vazio">Buscando a mesa…</p>
        }
      </div>
    </app-casca>

    @if (recortando(); as arquivo) {
      <app-recorte-imagem
        [arquivo]="arquivo"
        forma="capa"
        (salvar)="usarCapa($event)"
        (cancelar)="recortando.set(null)"
      />
    }
  `,
})
export class PainelMesaPagina {
  readonly id = input.required<string>();

  private readonly nuvem = inject(NuvemService);
  private readonly mesas = inject(MesasService);
  private readonly fichasService = inject(FichasService);
  private readonly conta = inject(ContaService);
  private readonly router = inject(Router);
  protected readonly linkDoConvite = linkDoConvite;
  protected readonly inicial = inicialDoNome;
  protected readonly linha = linhaDoPersonagem;
  protected readonly vida = porcentagemDaVida;

  /** undefined = carregando; null = não existe. */
  protected readonly mesa = signal<MesaRemota | null | undefined>(undefined);
  protected readonly inimigos = signal<Inimigo[]>([]);
  private readonly fichas = signal<Record<string, Personagem | null>>({});
  protected readonly confirmando = signal<string | null>(null);
  protected readonly conviteCopiado = signal(false);
  protected readonly conviteManual = signal(false);
  protected readonly recortando = signal<Blob | null>(null);
  protected readonly avisoDaImagem = signal('');
  private readonly ouvindoFichas = new Map<string, Cancelar>();
  private pararMesa: Cancelar | undefined;
  private pararInimigos: Cancelar | undefined;

  protected readonly souMestre = computed(() => {
    const m = this.mesa();
    return !!m && (!m.dono || m.dono === this.conta.usuario()?.uid);
  });
  protected readonly personagens = computed(() => {
    const fichas = this.fichas();
    return (this.mesa()?.fichas ?? []).flatMap((id) => (fichas[id] ? [fichas[id]!] : []));
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.pararMesa?.();
      this.pararMesa = this.mesas.observar(id, (m) => {
        this.mesa.set(m);
        if (m) this.seguirFichas(m.fichas);
        if (m && (!m.dono || m.dono === this.conta.usuario()?.uid))
          this.mesas.lembrar(m.id, m.nome);
      });
    });
    // Os inimigos: só o mestre (as regras recusam os outros).
    effect(() => {
      const m = this.mesa();
      const mestre = this.souMestre();
      this.pararInimigos?.();
      this.pararInimigos = undefined;
      if (m && mestre) {
        this.pararInimigos = this.nuvem.observarInimigos(m.id, (l) => this.inimigos.set(l));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.pararMesa?.();
      this.pararInimigos?.();
      for (const parar of this.ouvindoFichas.values()) parar();
    });
  }

  private seguirFichas(ids: string[]): void {
    for (const [id, parar] of [...this.ouvindoFichas]) {
      if (ids.includes(id)) continue;
      parar();
      this.ouvindoFichas.delete(id);
    }
    for (const id of ids) {
      if (this.ouvindoFichas.has(id)) continue;
      this.ouvindoFichas.set(
        id,
        this.fichasService.observar(id, (r) =>
          this.fichas.update((f) => ({ ...f, [id]: r?.personagem ?? null })),
        ),
      );
    }
  }

  protected criarInimigo(campo: HTMLInputElement): void {
    const m = this.mesa();
    if (!m) return;
    const novo = inimigoVazio(campo.value.trim() || 'Inimigo');
    this.nuvem.gravarInimigo(m.id, novo);
    this.router.navigate(['/mesa', m.id, 'inimigo', novo.id]);
  }

  protected duplicar(i: Inimigo): void {
    const m = this.mesa();
    if (!m) return;
    this.nuvem.gravarInimigo(
      m.id,
      duplicarInimigo(
        i,
        this.inimigos().map((x) => x.nome),
      ),
    );
  }

  protected excluir(i: Inimigo): void {
    const m = this.mesa();
    if (m) this.nuvem.apagarInimigo(m.id, i.id);
    this.confirmando.set(null);
  }

  protected async convidar(mesaId: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(linkDoConvite(mesaId));
      this.conviteCopiado.set(true);
      setTimeout(() => this.conviteCopiado.set(false), 2000);
    } catch {
      this.conviteManual.set(true);
    }
  }

  protected escolherArquivo(campo: HTMLInputElement): void {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    const problema = problemaDoArquivo(arquivo);
    this.avisoDaImagem.set(problema ?? '');
    if (!problema) this.recortando.set(arquivo);
  }

  protected usarCapa(dados: string): void {
    const m = this.mesa();
    this.recortando.set(null);
    if (m) this.nuvem.definirImagemDaMesa(m.id, dados);
  }

  protected tirarCapa(mesaId: string): void {
    this.nuvem.definirImagemDaMesa(mesaId, '');
  }
}
