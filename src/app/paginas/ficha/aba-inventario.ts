import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ATRASO_DO_ARRASTE } from '../../componentes/arrastar';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { ICONES_DE_ITEM, iconeDoItem } from '../../componentes/icones-itens';
import { Modal } from '../../componentes/modal';
import { CategoriaDeItem, Item, itemVazio, Personagem } from '../../modelos/personagem';
import {
  ataqueDoCatalogo,
  itemDoCatalogo,
  ItemDoLivro,
  juntarAtaque,
} from '../../regras/catalogo-itens';
import {
  capacidade,
  carga,
  CATEGORIAS_DE_ITEM,
  formatarPeso,
  pesoDaCategoria,
  pesoDoItem,
  totalEmOuro,
} from '../../regras/inventario';
import { reordenar } from '../../regras/ordem';
import { EntregasService } from '../../servicos/entregas.service';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { EscolherItem } from './escolher-item';

const MOEDAS: readonly { id: keyof Personagem['moedas']; nome: string; titulo: string }[] = [
  { id: 'pc', nome: 'pc', titulo: 'Peças de cobre' },
  { id: 'pp', nome: 'pp', titulo: 'Peças de prata' },
  { id: 'pe', nome: 'pe', titulo: 'Peças de electro' },
  { id: 'po', nome: 'po', titulo: 'Peças de ouro' },
  { id: 'pl', nome: 'pl', titulo: 'Peças de platina' },
];

/** Títulos das categorias na lista (no plural); a janela do item usa o nome curto. */
const TITULOS: Record<CategoriaDeItem, string> = {
  arma: 'Armas',
  armadura: 'Armaduras',
  consumivel: 'Consumíveis',
  aventura: 'Equipamento de aventura',
  tesouro: 'Tesouros',
  outro: 'Outros',
};

/**
 * Inventário como lista de aventureiro: "+ Item" escolhe um item do livro (a arma também vira ataque no Combate) ou cria
 * um em branco; os itens ficam agrupados por categoria, com a quantidade, o peso e, nas armas e armaduras, se estão
 * vestidos. No alto, as moedas (com o total em ouro) e a carga contra a Força.
 */
// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
/** Altura que o menu dos três pontinhos precisa abaixo do botão (px); sem ela, ele abre para cima. */
const ALTURA_DO_MENU = 140;

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-inventario',
  imports: [FormsModule, Modal, CdkDropList, CdkDrag, EscolherItem],
  templateUrl: './aba-inventario.html',
  host: { '(document:click)': 'fecharMenu()' },
})
export class AbaInventario {
  protected readonly estado = inject(EstadoFicha);
  protected readonly MOEDAS = MOEDAS;
  protected readonly CATEGORIAS = CATEGORIAS_DE_ITEM;
  protected readonly TITULOS = TITULOS;
  protected readonly ICONES = ICONES_DE_ITEM;
  protected readonly ATRASO_DO_ARRASTE = ATRASO_DO_ARRASTE;
  protected readonly icone = iconeDoItem;
  protected readonly peso = formatarPeso;
  protected readonly pesoDoItem = pesoDoItem;

  /** Janela de adicionar aberta (livro ou item em branco). */
  protected readonly adicionando = signal(false);
  /** Item aberto na janela de edição. */
  protected readonly aberto = signal<Item | null>(null);
  protected readonly confirmandoExclusao = signal(false);
  protected readonly escolhendoIcone = signal(false);
  protected readonly entregas = inject(EntregasService);
  /** O item cujo menu (os três pontinhos) está aberto. */
  protected readonly menuAberto = signal<string | null>(null);
  /**
   * Onde o menu aparece, na tela (ele fica fixo, por cima de tudo: a lista da categoria corta o que passa da borda).
   * Perto do pé da janela, abre para cima.
   */
  protected readonly posicaoDoMenu = signal<{ cima?: number; baixo?: number; direita: number }>({
    direita: 0,
  });
  /** O item sendo entregue a outra ficha da mesa (na janela de entregar): a quem e quantos. */
  protected readonly entregando = signal<Item | null>(null);
  protected readonly entregarPara = signal('');
  protected readonly entregarQuantos = signal(1);
  protected readonly erroDaEntrega = signal('');
  protected readonly enviandoEntrega = signal(false);

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  /** As categorias que têm itens, na ordem do livro. */
  protected categoriasComItens(): CategoriaDeItem[] {
    return CATEGORIAS_DE_ITEM.map((c) => c.id).filter((c) =>
      this.p.itens.some((i) => i.categoria === c),
    );
  }

  protected itensDa(categoria: CategoriaDeItem): Item[] {
    return this.p.itens.filter((i) => i.categoria === categoria);
  }

  protected pesoDaCategoria(categoria: CategoriaDeItem): number {
    return pesoDaCategoria(this.p, categoria);
  }

  protected carga(): number {
    return carga(this.p);
  }

  protected capacidade(): number {
    return capacidade(this.p);
  }

  protected porcentagemDaCarga(): number {
    return Math.min(100, (this.carga() / Math.max(1, this.capacidade())) * 100);
  }

  /** O total em ouro, sem centavos ("69 po"); com menos de 1, em prata. */
  protected totalEmOuro(): string {
    const total = totalEmOuro(this.p.moedas);
    return total >= 1 ? `${Math.floor(total)} po` : `${Math.round(total * 10)} pp`;
  }

  protected corDa(categoria: CategoriaDeItem): string {
    const cor = CATEGORIAS_DE_ITEM.find((c) => c.id === categoria)?.cor ?? 'cinza';
    return corEscolhida(cor, '--tinta-suave');
  }

  protected nomesNaFicha(): string[] {
    return this.p.itens.map((i) => i.nome);
  }

  protected criarEmBranco(nome = ''): void {
    this.adicionando.set(false);
    const item = itemVazio();
    item.nome = nome;
    this.p.itens = [...this.p.itens, item];
    this.abrir(item);
  }

  /** O item do livro entra na lista; a arma também entra como ataque em Combate (se ainda não houver um igual). */
  protected escolherDoLivro(escolhido: ItemDoLivro): void {
    this.p.itens = [...this.p.itens, itemDoCatalogo(escolhido)];
    const ataque = ataqueDoCatalogo(escolhido);
    if (ataque) this.p.ataques = juntarAtaque(this.p.ataques, ataque);
    this.adicionando.set(false);
    this.estado.salvarDepois();
  }

  protected mudarQuantidade(item: Item, passo: number): void {
    item.quantidade = Math.max(0, item.quantidade + passo);
    this.estado.salvarDepois();
  }

  protected alternarVestido(item: Item): void {
    item.equipado = !item.equipado;
    this.estado.salvarDepois();
  }

  /** Soltar um item arrastado: muda a ordem dentro da categoria. */
  protected soltar(e: CdkDragDrop<Item[], Item[], Item>): void {
    const alvo = e.container.data[e.currentIndex];
    if (!alvo || alvo === e.item.data) return;
    this.p.itens = reordenar(this.p.itens, e.item.data, alvo);
    this.estado.salvarDepois();
  }

  protected alternarMenu(id: string, evento: MouseEvent): void {
    evento.stopPropagation();
    const caixa = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    const direita = Math.max(8, window.innerWidth - caixa.right);
    this.posicaoDoMenu.set(
      window.innerHeight - caixa.bottom < ALTURA_DO_MENU
        ? { baixo: window.innerHeight - caixa.top + 4, direita }
        : { cima: caixa.bottom + 4, direita },
    );
    this.menuAberto.update((atual) => (atual === id ? null : id));
  }

  /** Clique fora do menu o fecha. */
  protected fecharMenu(): void {
    this.menuAberto.set(null);
  }

  protected comecarEntrega(item: Item): void {
    this.menuAberto.set(null);
    this.entregando.set(item);
    this.entregarPara.set(this.entregas.destinos()[0]?.id ?? '');
    this.entregarQuantos.set(Math.max(1, item.quantidade || 1));
    this.erroDaEntrega.set('');
  }

  /** Entrega e fecha a janela de entregar (o item saiu deste inventário, todo ou em parte). */
  protected async entregar(item: Item): Promise<void> {
    const para = this.entregas.destinos().find((d) => d.id === this.entregarPara());
    if (!para) return;
    this.enviandoEntrega.set(true);
    this.erroDaEntrega.set('');
    try {
      await this.entregas.entregar(item, this.entregarQuantos(), para);
      this.entregando.set(null);
    } catch {
      this.erroDaEntrega.set('Não deu para entregar agora. Confira a conexão e tente de novo.');
    } finally {
      this.enviandoEntrega.set(false);
    }
  }

  protected abrir(item: Item): void {
    this.aberto.set(item);
    this.confirmandoExclusao.set(false);
    this.escolhendoIcone.set(false);
  }

  /** Um item que ficou sem nome ao fechar sai da lista. */
  protected fechar(): void {
    const item = this.aberto();
    if (item && !item.nome.trim()) this.p.itens = this.p.itens.filter((i) => i !== item);
    this.aberto.set(null);
    this.estado.salvarDepois();
  }

  protected excluir(): void {
    const item = this.aberto();
    this.p.itens = this.p.itens.filter((i) => i !== item);
    this.aberto.set(null);
    this.estado.salvarDepois();
  }

  protected escolherIcone(item: Item, id: string): void {
    item.icone = id;
    this.escolhendoIcone.set(false);
  }

  /** O peso escrito no campo (aceita vírgula); vazio = não conta. */
  protected definirPeso(item: Item, texto: string): void {
    const valor = Number(String(texto).replace(',', '.'));
    item.peso = texto.trim() && Number.isFinite(valor) && valor >= 0 ? valor : null;
  }

  protected pesoEscrito(item: Item): string {
    return item.peso === null ? '' : String(item.peso).replace('.', ',');
  }

  protected vestivel(item: Item): boolean {
    return item.categoria === 'arma' || item.categoria === 'armadura';
  }
}
