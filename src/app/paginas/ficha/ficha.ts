import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { Cameras } from '../../componentes/cameras';
import { IconeDado } from '../../componentes/icone-dado';
import { linkDaFicha } from '../../regras/links';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { ChamadaService } from '../../servicos/chamada.service';
import { ContaService } from '../../servicos/conta.service';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { EntregasService } from '../../servicos/entregas.service';
import { RolagensService } from '../../servicos/rolagens.service';
import { AbaCombate } from './aba-combate';
import { AbaInventario } from './aba-inventario';
import { AbaMagias } from './aba-magias';
import { AbaPersonagem } from './aba-personagem';
import { Atributos } from './atributos';
import { Cabecalho } from './cabecalho';
import { PainelHabilidades } from './painel-habilidades';
import { PainelRolagens } from './painel-rolagens';
import { Pericias } from './pericias';
import { Sentidos } from './sentidos';

type Aba = 'combate' | 'habilidades' | 'magias' | 'inventario' | 'personagem';

const ABAS: readonly { id: Aba; nome: string }[] = [
  { id: 'combate', nome: 'Combate' },
  { id: 'habilidades', nome: 'Habilidades' },
  { id: 'magias', nome: 'Magias' },
  { id: 'inventario', nome: 'Inventário' },
  { id: 'personagem', nome: 'Personagem' },
];

/** Largura a partir da qual o painel de rolagens abre sozinho, ao lado da ficha. */
const LARGURA_PAINEL_FIXO = 1280;
const CHAVE_CAMERAS_NA_LATERAL = 'fichas.camerasNaLateral';
/** Acima disto o painel de rolagens é uma coluna ao lado da ficha (abaixo, uma gaveta: ver `_paginas.scss`). */
const TELA_LARGA = '(min-width: 1100px)';

/** As abas à vista: a da esquerda e, com a tela dividida, a da direita (null = uma aba só). */
type Paineis = readonly [Aba, Aba | null];

function abaValida(valor: unknown): Aba | null {
  return ABAS.find((a) => a.id === valor)?.id ?? null;
}

/** O arranjo guardado neste navegador (ou a aba única de antes, de quem já usava o site). */
function paineisSalvos(): Paineis {
  const salvos = lerLocal<unknown>('fichas.paineis');
  if (Array.isArray(salvos)) {
    const esquerda = abaValida(salvos[0]) ?? 'combate';
    const direita = abaValida(salvos[1]);
    return [esquerda, direita === esquerda ? null : direita];
  }
  return [abaValida(lerLocal<string>('fichas.aba')) ?? 'combate', null];
}

/** Ao dividir, a aba que aparece do outro lado. */
function outraAba(aba: Aba): Aba {
  return aba === 'combate' ? 'habilidades' : 'combate';
}

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-ficha',
  imports: [
    RouterLink,
    Casca,
    Cabecalho,
    Atributos,
    Sentidos,
    Pericias,
    AbaCombate,
    PainelHabilidades,
    AbaMagias,
    AbaInventario,
    AbaPersonagem,
    PainelRolagens,
    Cameras,
    IconeDado,
  ],
  providers: [EstadoFicha, EntregasService],
  templateUrl: './ficha.html',
})
export class FichaPagina {
  /** Vem da rota `ficha/:id`. */
  readonly id = input.required<string>();
  /** `?mesa=<id>`: o mestre abriu a ficha pela mesa. */
  readonly mesa = input<string>();

  protected readonly estado = inject(EstadoFicha);
  protected readonly entregas = inject(EntregasService);
  protected readonly rolagens = inject(RolagensService);
  protected readonly LADOS = [0, 1] as const;
  /** Aba sendo arrastada (para mostrar onde soltar). */
  protected readonly arrastando = signal<Aba | null>(null);
  private readonly chamada = inject(ChamadaService);
  /** Mesa das câmeras: a do mestre (pela URL) ou aquela em que o mestre pôs esta ficha. */
  protected readonly mesaDasCameras = computed(() => this.mesa() || this.estado.mesaDaFicha());
  protected readonly painelAberto = signal(
    lerLocal<boolean>('fichas.painelAberto') ?? window.innerWidth >= LARGURA_PAINEL_FIXO,
  );
  protected readonly linkCopiado = signal(false);
  /** O botão Rolagens pisca quando alguém tenta rolar com o painel fechado. */
  protected readonly chamandoRolagens = signal(false);

  protected readonly ABAS = ABAS;
  protected readonly paineis = signal<Paineis>(paineisSalvos());
  protected readonly camerasAbertas = signal(false);
  /** A pessoa encaixou as câmeras na coluna da direita (a escolha fica guardada). */
  private readonly camerasNaLateral = signal(lerLocal<boolean>(CHAVE_CAMERAS_NA_LATERAL) === true);
  /** A coluna da direita só existe em tela larga; na estreita, as rolagens viram gaveta e as câmeras, janelinha. */
  protected readonly telaLarga = signal(window.matchMedia(TELA_LARGA).matches);
  protected readonly camerasEncaixadas = computed(
    () => this.camerasNaLateral() && this.telaLarga(),
  );
  /** Com a chamada ligada, as câmeras ficam à vista (fechar o painel não pode deixar câmera escondida). */
  protected readonly camerasVisiveis = computed(
    () => this.camerasAbertas() || !!this.chamada.mesa(),
  );
  private readonly conta = inject(ContaService);
  /** Na própria ficha, o nome do personagem; vendo a de outra pessoa, o nome da conta (o mestre, um colega). */
  protected readonly nomeNasCameras = computed(() =>
    this.estado.somenteLeitura()
      ? this.conta.usuario()?.nome || 'Visitante'
      : this.estado.personagem()?.nome || 'Jogador',
  );

  constructor() {
    const titulo = inject(Title);
    // Só o id e a mesa disparam: o carregamento lê a lista de fichas, que muda a cada salvamento.
    effect(() => {
      const id = this.id();
      const peloMestre = !!this.mesa();
      untracked(() => this.estado.carregar(id, peloMestre));
    });
    effect(() => {
      const p = this.estado.personagem();
      titulo.setTitle(p?.nome ? `${p.nome} | Dungeons & Fichas` : 'Dungeons & Fichas');
    });
    // A barra de abas rola quando não cabe (tela dividida): a aba aberta fica sempre à vista.
    effect(() => {
      this.paineis();
      setTimeout(() =>
        document
          .querySelectorAll('.abas .aba[aria-selected="true"]')
          .forEach((aba) => aba.scrollIntoView({ block: 'nearest', inline: 'nearest' })),
      );
    });
    // Os dados só rolam com o painel de Rolagens aberto (onde o resultado aparece).
    effect(() => this.rolagens.painelAberto.set(this.painelAberto()));
    const largura = window.matchMedia(TELA_LARGA);
    const mudouLargura = () => this.telaLarga.set(largura.matches);
    largura.addEventListener('change', mudouLargura);
    inject(DestroyRef).onDestroy(() => largura.removeEventListener('change', mudouLargura));
    inject(DestroyRef).onDestroy(() => this.rolagens.painelAberto.set(false));
  }

  private mudarPaineis(paineis: Paineis): void {
    this.paineis.set(paineis);
    gravarLocal('fichas.paineis', paineis);
  }

  /** Mostra a aba naquele lado; se ela já estava aberta no outro, os dois trocam de lugar. */
  protected escolherAba(aba: Aba, lado: 0 | 1 = 0): void {
    const [esquerda, direita] = this.paineis();
    if (lado === 0) {
      this.mudarPaineis(direita === aba ? [aba, esquerda] : [aba, direita]);
    } else {
      this.mudarPaineis(esquerda === aba ? [direita ?? outraAba(aba), aba] : [esquerda, aba]);
    }
  }

  protected dividir(): void {
    const [esquerda] = this.paineis();
    this.mudarPaineis([esquerda, outraAba(esquerda)]);
  }

  protected fecharLado(): void {
    this.mudarPaineis([this.paineis()[0], null]);
  }

  protected arrastar(aba: Aba, evento: DragEvent): void {
    evento.dataTransfer?.setData('text/plain', aba);
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
    this.arrastando.set(aba);
  }

  protected permitirSoltar(evento: DragEvent): void {
    if (this.arrastando() !== null) evento.preventDefault();
  }

  protected soltar(lado: 0 | 1, evento: DragEvent): void {
    evento.preventDefault();
    const aba = this.arrastando();
    this.arrastando.set(null);
    if (aba) this.escolherAba(aba, lado);
  }

  protected fimDoArrasto(): void {
    this.arrastando.set(null);
  }

  /** Com o painel fechado os dados não rolam: um clique num item de rolar faz o botão Rolagens piscar. */
  protected lembrarRolagens(evento: MouseEvent): void {
    if (this.rolagens.podeRolar() || !(evento.target as HTMLElement).closest?.('.rolavel')) return;
    // Painel aberto, mas rolagens desligadas: pisca o "Ativar rolagens".
    if (this.painelAberto()) {
      this.rolagens.lembrarAtivar();
      return;
    }
    this.chamandoRolagens.set(false);
    setTimeout(() => {
      this.chamandoRolagens.set(true);
      setTimeout(() => this.chamandoRolagens.set(false), 1200);
    });
  }

  /** Encaixa as câmeras na coluna da direita ou as solta na janelinha. */
  protected encaixarCameras(sim: boolean): void {
    this.camerasNaLateral.set(sim);
    gravarLocal(CHAVE_CAMERAS_NA_LATERAL, sim);
  }

  protected alternarPainel(): void {
    this.painelAberto.update((v) => !v);
    gravarLocal('fichas.painelAberto', this.painelAberto());
  }

  /** Link para o mestre pôr a ficha na mesa dele. */
  protected async copiarLink(): Promise<void> {
    const p = this.estado.personagem();
    if (!p) return;
    this.estado.salvarAgora();
    this.estado.publicar();
    const link = linkDaFicha(p.id);
    try {
      await navigator.clipboard.writeText(link);
      this.linkCopiado.set(true);
      setTimeout(() => this.linkCopiado.set(false), 2000);
    } catch {
      prompt('Copie o link da ficha:', link);
    }
  }
}
