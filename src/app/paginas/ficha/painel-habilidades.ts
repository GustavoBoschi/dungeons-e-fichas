import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EditorRico } from '../../componentes/editor-rico';
import {
  ICONE_DA_ORIGEM,
  ICONES_DE_RECARGA,
  corDaHabilidade,
  iconeDeHabilidade,
} from '../../componentes/icones-habilidades';
import { Modal } from '../../componentes/modal';
import { SeletorAparencia } from '../../componentes/seletor-aparencia';
import {
  Habilidade,
  habilidadeVazia,
  OrigemHabilidade,
  Personagem,
} from '../../modelos/personagem';
import {
  gruposDaFicha,
  habilidadeDoCatalogo,
  HabilidadeDoLivro,
} from '../../regras/catalogo-habilidades';
import { htmlParaTexto, resumir } from '../../regras/texto-rico';
import { REGRAS_DE_USOS, usosMaximos } from '../../regras/usos';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { EscolherHabilidade } from './escolher-habilidade';
import { ATRASO_DO_ARRASTE } from '../../componentes/arrastar';

export const ORIGENS: readonly { id: OrigemHabilidade; nome: string; singular: string }[] = [
  { id: 'raca', nome: 'Raça', singular: 'Habilidade de raça' },
  { id: 'classe', nome: 'Classe', singular: 'Habilidade de classe' },
  { id: 'talento', nome: 'Talentos', singular: 'Talento' },
  { id: 'outra', nome: 'Outras', singular: 'Outra habilidade' },
];

const RECARGAS: Record<string, string> = {
  curto: 'Recupera no descanso curto.',
  longo: 'Recupera no descanso longo.',
};

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-painel-habilidades',
  imports: [
    FormsModule,
    Modal,
    EditorRico,
    EscolherHabilidade,
    CdkDropList,
    CdkDrag,
    SeletorAparencia,
  ],
  host: { class: 'habilidades-host' },
  templateUrl: './painel-habilidades.html',
})
export class PainelHabilidades {
  protected readonly estado = inject(EstadoFicha);
  protected readonly ORIGENS = ORIGENS;
  protected readonly ATRASO_DO_ARRASTE = ATRASO_DO_ARRASTE;
  protected readonly RECARGAS = RECARGAS;

  protected readonly aberta = signal<Habilidade | null>(null);
  protected readonly editando = signal(false);
  protected readonly confirmandoExclusao = signal(false);
  /** A escolha entre pegar uma habilidade do livro ou criar uma. */
  protected readonly adicionando = signal(false);

  protected readonly ICONES_DE_RECARGA = ICONES_DE_RECARGA;
  protected readonly corDaHabilidade = corDaHabilidade;
  protected readonly REGRAS_DE_USOS = REGRAS_DE_USOS;
  protected readonly usosMaximos = usosMaximos;

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  /** Soltar uma carta arrastada: muda a ordem das habilidades na ficha ("+ Nova" fica sempre no fim). */
  protected soltar(e: CdkDragDrop<unknown>): void {
    const fim = this.p.habilidades.length - 1;
    const para = Math.min(e.currentIndex, fim);
    if (e.previousIndex === para || e.previousIndex > fim) return;
    moveItemInArray(this.p.habilidades, e.previousIndex, para);
    this.estado.salvarDepois();
  }

  protected icone(h: Habilidade) {
    return iconeDeHabilidade(h.icone, h.origem);
  }

  protected iconeDaOrigem(origem: OrigemHabilidade) {
    return iconeDeHabilidade(ICONE_DA_ORIGEM[origem], origem);
  }

  /** "Raça", "Classe", "Talento", "Outra": escrito na carta, ao lado do selo. */
  protected origemCurta(origem: OrigemHabilidade): string {
    return { raca: 'Raça', classe: 'Classe', talento: 'Talento', outra: 'Outra' }[origem];
  }

  protected resumo(h: Habilidade): string {
    return resumir(h.resumo, h.descricao);
  }

  protected nomeDaOrigem(origem: OrigemHabilidade): string {
    return ORIGENS.find((o) => o.id === origem)?.singular ?? '';
  }

  /** Classes e raças escritas no cabeçalho, para o catálogo abrir com o que vale para elas. */
  protected gruposDaFicha(): string[] {
    return gruposDaFicha(this.p.classe, this.p.raca);
  }

  /** Ids do catálogo das habilidades que a ficha já tem. */
  protected doCatalogo(): string[] {
    return this.p.habilidades.map((h) => h.catalogo).filter(Boolean);
  }

  protected criarEmBranco(nome = ''): void {
    this.adicionando.set(false);
    this.nova('classe', nome);
  }

  protected escolherDoLivro(escolhida: HabilidadeDoLivro): void {
    this.p.habilidades.push(habilidadeDoCatalogo(escolhida));
    this.adicionando.set(false);
    this.estado.salvarDepois();
  }

  protected nova(origem: OrigemHabilidade, nome = ''): void {
    const h = habilidadeVazia(origem);
    h.nome = nome;
    this.p.habilidades.push(h);
    this.abrir(h, true);
  }

  protected abrir(h: Habilidade, editar = false): void {
    this.aberta.set(h);
    this.editando.set(editar);
    this.confirmandoExclusao.set(false);
  }

  /** Uma habilidade nova fechada sem nada escrito não fica na ficha. */
  protected fechar(): void {
    const h = this.aberta();
    if (h && !h.nome.trim() && !h.resumo.trim() && !htmlParaTexto(h.descricao)) {
      this.p.habilidades = this.p.habilidades.filter((x) => x !== h);
    }
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  protected excluir(): void {
    const h = this.aberta();
    this.p.habilidades = this.p.habilidades.filter((x) => x !== h);
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  protected usos(h: Habilidade): number[] {
    const max = usosMaximos(this.p, h) ?? 0;
    return Array.from({ length: max }, (_, i) => i);
  }

  protected disponiveis(h: Habilidade): number {
    const max = this.usos(h).length;
    return Math.max(0, max - Math.min(max, h.usosGastos));
  }

  /** Clicar num uso disponível gasta até ele; num gasto, recupera até ele. */
  protected marcarUso(h: Habilidade, i: number, evento: Event): void {
    evento.stopPropagation();
    const max = this.usos(h).length;
    const disponiveis = this.disponiveis(h);
    h.usosGastos = max - (i < disponiveis ? i : i + 1);
    this.estado.salvarDepois();
  }
}
