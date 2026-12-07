import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { Personagem } from '../../modelos/personagem';
import { caDoPersonagem } from '../../regras/calculos';
import { nomeCurto } from '../../regras/conta';
import {
  inicialDoNome,
  linhaDoPersonagem,
  porcentagemDaVida,
  racaEClasse,
} from '../../regras/retrato';
import { lerLocal } from '../../servicos/armazenamento';
import { ContaService } from '../../servicos/conta.service';
import { CHAVE_ULTIMA_FICHA } from '../../servicos/estado-ficha.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';

/** Personagens mostrados no Início; o resto fica em "Ver todos". */
const NO_INICIO = 6;

/** "Bom dia", "Boa tarde" ou "Boa noite", pela hora deste computador. */
function saudacao(hora = new Date().getHours()): string {
  return hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite';
}

/**
 * Início: a saudação, "continuar de onde parou" (a última ficha da pessoa aberta aqui), os personagens em cartões e,
 * ao lado, as mesas da pessoa, dizendo em cada uma se ela é mestre ou jogador.
 */
@Component({
  selector: 'app-inicio',
  imports: [RouterLink, Casca],
  template: `
    <app-casca>
      <div class="inicio">
        <header class="inicio-cab">
          <div>
            <h1>{{ saudacao }}, {{ nome() }}.</h1>
            <p class="lista-sub">{{ resumo() }}</p>
          </div>
          <div class="inicio-cab-acoes">
            <a class="botao" routerLink="/mestre">Criar mesa</a>
            <button type="button" class="botao principal" (click)="novaFicha()">Criar ficha</button>
          </div>
        </header>

        @if (ultima(); as u) {
          <a class="continuar" [routerLink]="['/ficha', u.p.id]">
            <span class="retrato-quadro continuar-retrato">
              @if (u.p.detalhes.aparenciaImagem) {
                <img [src]="u.p.detalhes.aparenciaImagem" alt="" />
              } @else {
                <span class="retrato-letra" aria-hidden="true">{{ inicial(u.p.nome) }}</span>
              }
            </span>
            <span class="continuar-texto">
              <small class="continuar-rotulo">continuar de onde parou</small>
              <span class="continuar-nome">{{ u.p.nome || 'Sem nome' }}</span>
              <span class="lista-sub"
                >{{ linha(u.p) || 'Ficha em branco' }}{{ u.mesa ? ', na ' + u.mesa : '' }}</span
              >
              @if (vida(u.p); as v) {
                <span class="ficha-vida continuar-vida" [class.baixa]="v <= 30"
                  ><i [style.width.%]="v"></i
                ></span>
                <small class="lista-sub"
                  >{{ u.p.pvAtual ?? u.p.pvMax }} de {{ u.p.pvMax }} PV</small
                >
              }
            </span>
            <span class="botao principal">Abrir a ficha</span>
          </a>
        }

        <div class="inicio-colunas">
          <section>
            <div class="inicio-sec">
              <h2>Seus personagens</h2>
              @if (fichas.fichas().length > NO_INICIO) {
                <a class="inicio-ver" routerLink="/jogador"
                  >Ver todos ({{ fichas.fichas().length }})</a
                >
              }
            </div>
            <ul class="fichas-grade inicio-fichas">
              @for (p of personagens(); track p.id) {
                <li class="retrato-cartao ficha-cartao">
                  <a class="ficha-abrir" [routerLink]="['/ficha', p.id]">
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
                  </a>
                </li>
              }
              <li class="inicio-nova">
                <button type="button" (click)="novaFicha()">+ Criar ficha</button>
              </li>
            </ul>
          </section>

          <section>
            <div class="inicio-sec">
              <h2>Suas mesas</h2>
              <a class="inicio-ver" routerLink="/mestre">Abrir pelo link</a>
            </div>
            @if (mesas.daPessoa().length) {
              <ul class="inicio-mesas">
                @for (m of mesas.daPessoa(); track m.id) {
                  <li>
                    @if (m.papel === 'mestre') {
                      <a [routerLink]="['/mesa', m.id, 'painel']">
                        <span class="inicio-mesa-nome">{{ m.nome || 'Mesa sem nome' }}</span>
                        <small class="lista-sub">Você conduz esta mesa</small>
                        <span class="papel mestre">mestre</span>
                      </a>
                    } @else {
                      <a [routerLink]="['/mesa', m.id]">
                        <span class="inicio-mesa-nome">{{ m.nome || 'Mesa' }}</span>
                        <small class="lista-sub">Você joga com {{ m.ficha!.nome }}</small>
                        <span class="papel jogador">jogador</span>
                      </a>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="inicio-vazio">
                Nenhuma mesa ainda. Crie uma para conduzir, ou mande o link de uma ficha para o
                mestre pôr você na mesa dele.
              </p>
            }
          </section>
        </div>

        <!-- Crédito que a licença do SRD pede para o conteúdo dos catálogos. -->
        <p class="inicio-credito">
          Magias, habilidades, equipamento e monstros dos catálogos: SRD 5.1 da Wizards of the
          Coast, sob a licença
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener"
            >CC BY 4.0</a
          >, traduzido.
        </p>
      </div>
    </app-casca>
  `,
})
export class InicioPagina {
  protected readonly fichas = inject(FichasService);
  protected readonly mesas = inject(MesasService);
  private readonly conta = inject(ContaService);
  private readonly router = inject(Router);
  protected readonly NO_INICIO = NO_INICIO;
  protected readonly saudacao = saudacao();
  protected readonly inicial = inicialDoNome;
  protected readonly linha = linhaDoPersonagem;
  protected readonly racaEClasse = racaEClasse;
  protected readonly vida = porcentagemDaVida;
  protected readonly caDoPersonagem = caDoPersonagem;

  protected readonly nome = computed(() => {
    const u = this.conta.usuario();
    return u ? nomeCurto(u.nome, u.email) : 'aventureiro';
  });

  protected readonly personagens = computed(() => this.fichas.fichas().slice(0, NO_INICIO));

  protected readonly resumo = computed(() => {
    const f = this.fichas.fichas().length;
    const m = this.mesas.daPessoa().length;
    if (!f && !m) return 'Crie o seu primeiro personagem para começar.';
    const fichas = f === 1 ? 'um personagem' : `${f} personagens`;
    const mesas = m === 1 ? 'uma mesa' : `${m} mesas`;
    return `Você tem ${fichas} e ${mesas}.`;
  });

  /** A última ficha da pessoa aberta aqui, com a mesa em que ela está (se estiver numa). */
  protected readonly ultima = computed(() => {
    const id = lerLocal<string>(CHAVE_ULTIMA_FICHA);
    const p = id ? this.fichas.obter(id) : undefined;
    if (!p) return null;
    const mesaId = this.fichas.mesaDe()[p.id];
    const mesa = mesaId ? this.mesas.daPessoa().find((m) => m.id === mesaId)?.nome : '';
    return { p, mesa: mesa || '' };
  });

  protected novaFicha(): void {
    const p: Personagem = this.fichas.criar();
    this.router.navigate(['/ficha', p.id]);
  }
}
