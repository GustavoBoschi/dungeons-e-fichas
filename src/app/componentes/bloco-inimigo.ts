import { Component, computed, inject, input, output, signal } from '@angular/core';
import { AcaoDoInimigo, Inimigo, TIPOS_DE_ACAO } from '../modelos/inimigo';
import { ATRIBUTOS } from '../regras/atributos';
import { formatarBonus, modificador } from '../regras/calculos';
import { rolarD20, rolarExpressao } from '../regras/dados';
import { bonusDoNd, mudarVida, xpDoNd } from '../regras/inimigos';
import { inicialDoNome } from '../regras/retrato';
import { NuvemService } from '../servicos/nuvem.service';

interface RolagemDoMestre {
  id: number;
  rotulo: string;
  detalhe: string;
  total: number;
  marca: '' | 'critico' | 'falha';
}

/** Quantas rolagens do mestre ficam à vista no bloco. */
const ROLAGENS_A_VISTA = 6;

/**
 * O bloco de estatísticas de um inimigo, para o mestre usar no jogo: vida com dano e cura, atributos e ações que rolam
 * (o resultado fica só aqui, à vista dele), e pôr o inimigo na iniciativa da mesa. Mudou a vida, avisa (`mudou`).
 */
@Component({
  selector: 'app-bloco-inimigo',
  host: { class: 'bloco-inimigo' },
  template: `
    @let i = inimigo();
    <header class="bloco-topo">
      <span class="bloco-retrato" aria-hidden="true">
        @if (i.imagem) {
          <img [src]="i.imagem" alt="" />
        } @else {
          {{ inicial(i.nome) }}
        }
      </span>
      <div>
        <h3>{{ i.nome || 'Inimigo sem nome' }}</h3>
        @if (i.descricao) {
          <p>{{ i.descricao }}</p>
        }
      </div>
    </header>

    <div class="bloco-numeros">
      <span class="bloco-num">
        <small>CA</small><b>{{ i.ca ?? '—' }}</b>
        @if (i.caNota) {
          <em>{{ i.caNota }}</em>
        }
      </span>
      <span class="bloco-num bloco-vida">
        <small>Vida</small>
        <b
          >{{ i.pvAtual ?? i.pvMax ?? '—' }}<i>/{{ i.pvMax ?? '—' }}</i></b
        >
        @if (i.pvMax) {
          <span class="bloco-barra"><span [style.width.%]="porcentagem()"></span></span>
        }
      </span>
      <span class="bloco-num">
        <small>Deslocamento</small><b class="bloco-texto">{{ i.deslocamento || '—' }}</b>
      </span>
    </div>

    @if (!soLeitura()) {
      <form class="bloco-dano" (submit)="$event.preventDefault()">
        <input #quanto inputmode="numeric" placeholder="0" aria-label="Quanto de dano ou cura" />
        <button type="button" class="botao perigo" (click)="vida(quanto, 1)">Dano</button>
        <button type="button" class="botao" (click)="vida(quanto, -1)">Cura</button>
        <button type="button" class="botao" (click)="porNaIniciativa()" [disabled]="!mesa()">
          {{ naIniciativa() ? 'Na iniciativa: ' + naIniciativa() : 'Pôr na iniciativa' }}
        </button>
      </form>
    }

    <ul class="bloco-atributos" aria-label="Atributos (clique para rolar o teste)">
      @for (a of ATRIBUTOS; track a.id) {
        <li>
          <button type="button" (click)="rolarTeste(a.nome, i.atributos[a.id])">
            <small>{{ a.abrev }}</small>
            <b>{{ i.atributos[a.id] ?? '—' }}</b>
            <span>{{ fmt(mod(i.atributos[a.id])) }}</span>
          </button>
        </li>
      }
    </ul>

    <dl class="bloco-props">
      @for (p of propriedades(); track p.nome) {
        <dt>{{ p.nome }}</dt>
        <dd>{{ p.valor }}</dd>
      }
      <dt>Desafio</dt>
      <dd>
        {{ i.nd }}
        @if (xp(i.nd); as x) {
          ({{ x }} XP)
        }
        · proficiência {{ fmt(bonus(i.nd)) }}
      </dd>
    </dl>

    @for (t of TIPOS; track t.id) {
      @if (acoesDo(t.id).length) {
        <section class="bloco-acoes">
          <h4>{{ t.nome }}</h4>
          @for (a of acoesDo(t.id); track a.id) {
            <div class="bloco-acao">
              <p>
                <b>{{ a.nome || 'Sem nome' }}.</b>
                {{ a.texto }}
              </p>
              @if (a.acerto !== null || a.dano) {
                <span class="bloco-rolar">
                  @if (a.acerto !== null) {
                    <button type="button" class="botao" (click)="rolarAcerto(a)">
                      Acerto {{ fmt(a.acerto) }}
                    </button>
                  }
                  @if (a.dano) {
                    <button type="button" class="botao" (click)="rolarDano(a)">
                      Dano {{ a.dano }} {{ a.tipoDano }}
                    </button>
                  }
                </span>
              }
            </div>
          }
        </section>
      }
    }

    @if (i.notas) {
      <p class="bloco-notas">{{ i.notas }}</p>
    }

    @if (rolagens().length) {
      <section class="bloco-log" aria-label="Rolagens do mestre">
        <h4>Rolagens</h4>
        <ol>
          @for (r of rolagens(); track r.id) {
            <li [class.critico]="r.marca === 'critico'" [class.falha]="r.marca === 'falha'">
              <span>
                <b>{{ r.rotulo }}</b>
                <small>{{ r.detalhe }}</small>
              </span>
              <strong>{{ r.total }}</strong>
            </li>
          }
        </ol>
      </section>
    }
  `,
})
export class BlocoInimigo {
  readonly inimigo = input.required<Inimigo>();
  /** A mesa do inimigo (para pôr na iniciativa); '' = sem mesa. */
  readonly mesa = input('');
  /** O valor que este inimigo já tem na iniciativa, para o botão mostrar. */
  readonly naIniciativa = input<number | null>(null);
  /** Só para ver (o bestiário): sem dano, cura e iniciativa; os testes e ataques ainda rolam aqui. */
  readonly soLeitura = input(false);
  readonly mudou = output<Inimigo>();

  private readonly nuvem = inject(NuvemService);
  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly TIPOS = TIPOS_DE_ACAO;
  protected readonly fmt = formatarBonus;
  protected readonly mod = modificador;
  protected readonly xp = xpDoNd;
  protected readonly bonus = bonusDoNd;
  protected readonly inicial = (nome: string) => inicialDoNome(nome || '?');
  protected readonly rolagens = signal<RolagemDoMestre[]>([]);
  private contador = 0;

  protected readonly porcentagem = computed(() => {
    const i = this.inimigo();
    if (!i.pvMax) return 0;
    return Math.max(0, Math.min(100, ((i.pvAtual ?? i.pvMax) / i.pvMax) * 100));
  });

  /** As linhas de texto do bloco que estão preenchidas. */
  protected readonly propriedades = computed(() => {
    const i = this.inimigo();
    return [
      { nome: 'Salvaguardas', valor: i.salvaguardas },
      { nome: 'Perícias', valor: i.pericias },
      { nome: 'Vulnerabilidades', valor: i.vulnerabilidades },
      { nome: 'Resistências', valor: i.resistencias },
      { nome: 'Imunidades', valor: i.imunidades },
      { nome: 'Sentidos', valor: i.sentidos },
      { nome: 'Idiomas', valor: i.idiomas },
    ].filter((p) => p.valor.trim());
  });

  protected acoesDo(tipo: string): AcaoDoInimigo[] {
    return this.inimigo().acoes.filter((a) => a.tipo === tipo);
  }

  /** Dano (sinal 1) ou cura (sinal -1) do número escrito. */
  protected vida(campo: HTMLInputElement, sinal: 1 | -1): void {
    const quanto = Number.parseInt(campo.value, 10);
    if (!Number.isFinite(quanto) || quanto <= 0) return;
    const i = this.inimigo();
    this.mudou.emit({ ...i, pvAtual: mudarVida(i, quanto * sinal), atualizadoEm: Date.now() });
    campo.value = '';
  }

  protected porNaIniciativa(): void {
    const i = this.inimigo();
    const d = rolarD20(modificador(i.atributos.des), 'normal');
    this.registrar(
      'Iniciativa',
      `d20 (${d.natural}) ${formatarBonus(d.bonus)}`,
      d.total,
      d.natural,
    );
    this.nuvem.gravarIniciativa(this.mesa(), i.id, i.nome || 'Inimigo', d.total, 'inimigo');
  }

  protected rolarTeste(nome: string, valor: number | null): void {
    const d = rolarD20(modificador(valor), 'normal');
    this.registrar(nome, `d20 (${d.natural}) ${formatarBonus(d.bonus)}`, d.total, d.natural);
  }

  protected rolarAcerto(a: AcaoDoInimigo): void {
    const d = rolarD20(a.acerto ?? 0, 'normal');
    this.registrar(
      `Acerto: ${a.nome}`,
      `d20 (${d.natural}) ${formatarBonus(d.bonus)}`,
      d.total,
      d.natural,
    );
  }

  protected rolarDano(a: AcaoDoInimigo): void {
    const r = rolarExpressao(a.dano);
    if (!r) return;
    const detalhe = r.partes
      .map((p) => (p.resultados.length ? `${p.texto} [${p.resultados.join(', ')}]` : p.texto))
      .join(' ');
    this.registrar(`Dano: ${a.nome}`, `${detalhe} ${a.tipoDano}`.trim(), r.total, 0);
  }

  private registrar(rotulo: string, detalhe: string, total: number, natural: number): void {
    const marca = natural === 20 ? 'critico' : natural === 1 ? 'falha' : '';
    this.rolagens.update((l) =>
      [{ id: ++this.contador, rotulo, detalhe, total, marca } as RolagemDoMestre, ...l].slice(
        0,
        ROLAGENS_A_VISTA,
      ),
    );
  }
}
