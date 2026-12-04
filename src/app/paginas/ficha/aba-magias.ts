import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EditorRico } from '../../componentes/editor-rico';
import { IconeDado, iconeDoDado } from '../../componentes/icone-dado';
import {
  ICONE_DE_CONCENTRACAO,
  ICONE_DE_RITUAL,
  iconeDaMagia,
} from '../../componentes/icones-magias';
import { Modal } from '../../componentes/modal';
import { SeletorAparencia } from '../../componentes/seletor-aparencia';
import { EscolherMagia } from './escolher-magia';
import { SeletorDano } from '../../componentes/seletor-dano';
import { SeletorTipoDano, tipoDeDano } from '../../componentes/seletor-tipo-dano';
import {
  CORES_DAS_ROLAGENS,
  EspacoMagia,
  Magia,
  magiaVazia,
  Personagem,
} from '../../modelos/personagem';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { corDaMagia as corDaMagiaOuEscola } from '../../regras/cores-padrao';
import { ATRIBUTOS } from '../../regras/atributos';
import { ataqueDeMagia, cdDeMagia, formatarBonus } from '../../regras/calculos';
import { magiaDoCatalogo, MagiaDoLivro } from '../../regras/catalogo-magias';
import { dadoPrincipal } from '../../regras/dados';
import {
  contarPreparadas,
  danoDaMagia,
  ESCOLAS,
  gastarEspaco,
  livresDe,
  niveisParaConjurar,
  nomeDoNivel,
  preparadasMaximas,
  REGRAS_DE_PREPARADAS,
  ROMANOS,
  totalDe,
} from '../../regras/magias';
import { htmlParaTexto, resumir } from '../../regras/texto-rico';
import { efeitoNoCartao, TIPOS_DE_ACAO, tipoDaMagia } from '../../regras/turno';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { ATRASO_DO_ARRASTE } from '../../componentes/arrastar';
import { reordenar } from '../../regras/ordem';
import { RolagensService } from '../../servicos/rolagens.service';

const NIVEIS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Sugestões do campo de tempo de conjuração (o campo aceita qualquer texto). */
const TEMPOS = ['1 ação', '1 ação bônus', '1 reação', '1 minuto', '10 minutos', '1 hora'];

interface Fileira {
  nivel: number;
  magias: Magia[];
}

/**
 * Aba Magias como uma barra de feitiços: cada nível é uma fileira com o numeral, as gemas dos espaços e os ícones
 * das magias (o desenho da escola, o símbolo da ação no canto). Clicar num ícone abre a carta da magia ao lado,
 * com o efeito, as rolagens e os botões de conjurar.
 */
// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-magias',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    Modal,
    EditorRico,
    SeletorDano,
    SeletorTipoDano,
    IconeDado,
    EscolherMagia,
    SeletorAparencia,
    CdkDropList,
    CdkDrag,
  ],
  templateUrl: './aba-magias.html',
})
export class AbaMagias {
  protected readonly estado = inject(EstadoFicha);
  private readonly rolagens = inject(RolagensService);

  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly ESCOLAS = ESCOLAS;
  protected readonly ROMANOS = ROMANOS;
  protected readonly NIVEIS = NIVEIS;
  protected readonly TEMPOS = TEMPOS;
  protected readonly REGRAS_DE_PREPARADAS = REGRAS_DE_PREPARADAS;
  protected readonly ICONE_DE_CONCENTRACAO = ICONE_DE_CONCENTRACAO;
  protected readonly ICONE_DE_RITUAL = ICONE_DE_RITUAL;
  protected readonly fmt = formatarBonus;
  protected readonly cdDeMagia = cdDeMagia;
  protected readonly ataqueDeMagia = ataqueDeMagia;
  protected readonly nomeDoNivel = nomeDoNivel;
  protected readonly livresDe = livresDe;
  protected readonly totalDe = totalDe;
  protected readonly niveisParaConjurar = niveisParaConjurar;
  protected readonly iconeDaMagia = iconeDaMagia;
  protected readonly tipoDaMagia = tipoDaMagia;
  protected readonly tipoDeDano = tipoDeDano;
  protected readonly contarPreparadas = contarPreparadas;
  protected readonly preparadasMaximas = preparadasMaximas;
  protected readonly CORES = CORES_DAS_ROLAGENS;
  protected readonly ATRASO_DO_ARRASTE = ATRASO_DO_ARRASTE;

  /** Mostra os campos de quantidade de espaços por nível e o limite de preparadas. */
  protected readonly configurando = signal(false);
  protected readonly soPreparadas = signal(false);
  /** Id da magia cuja carta está aberta ao lado da barra. */
  protected readonly selecionada = signal<string | null>(null);
  /** Nível de espaço escolhido na carta (o último conjurado); null = o menor livre. */
  private readonly nivelEscolhido = signal<number | null>(null);
  /** Magia aberta na janela (leitura da descrição ou edição). */
  protected readonly aberta = signal<Magia | null>(null);
  protected readonly editando = signal(false);
  protected readonly confirmandoExclusao = signal(false);
  /** Escolha entre pegar uma magia do livro ou criar uma; `nivel` é o da fileira (null = sem fileira). */
  protected readonly adicionando = signal<{ nivel: number | null } | null>(null);

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected get m(): Personagem['magias'] {
    return this.p.magias;
  }

  /**
   * Uma fileira por nível que tem espaços ou magias (configurando, todos os níveis, para dar onde adicionar e
   * escrever os espaços).
   */
  protected fileiras(): Fileira[] {
    // Dentro de cada nível, a ordem é a da ficha (a que a pessoa arrumou arrastando).
    const lista = this.m.conhecidas.filter(
      (mg) => !this.soPreparadas() || mg.nivel === 0 || mg.preparada,
    );
    return NIVEIS.filter(
      (n) =>
        this.configurando() ||
        lista.some((mg) => mg.nivel === n) ||
        (n > 0 && totalDe(this.m.espacos[n - 1]) > 0),
    ).map((nivel) => ({ nivel, magias: lista.filter((mg) => mg.nivel === nivel) }));
  }

  /** Soltar um ícone arrastado na fileira: a magia vai para o lugar da que estava ali. */
  protected soltarMagia(e: CdkDragDrop<Magia[]>): void {
    const lista = e.container.data;
    const item = lista[e.previousIndex];
    const alvo = lista[e.currentIndex];
    if (!item || !alvo || item === alvo) return;
    this.m.conhecidas = reordenar(this.m.conhecidas, item, alvo);
    this.estado.salvarDepois();
  }

  protected gemas(e: EspacoMagia): number[] {
    return Array.from({ length: totalDe(e) }, (_, i) => i);
  }

  /** Clicar numa gema acesa gasta até ela; numa apagada, recupera até ela. */
  protected clicarGema(e: EspacoMagia, i: number): void {
    const livres = livresDe(e);
    e.usados = totalDe(e) - (i < livres ? i : i + 1);
    this.estado.salvarDepois();
  }

  protected escolhida(): Magia | null {
    const id = this.selecionada();
    return this.m.conhecidas.find((mg) => mg.id === id) ?? null;
  }

  protected selecionar(mg: Magia): void {
    this.selecionada.update((atual) => (atual === mg.id ? null : mg.id));
    this.nivelEscolhido.set(null);
  }

  /** Botão direito num ícone prepara ou desprepara, sem abrir o menu do navegador. Truques estão sempre à mão. */
  protected alternarPreparada(mg: Magia, evento?: Event): void {
    evento?.preventDefault();
    if (mg.nivel === 0) return;
    mg.preparada = !mg.preparada;
    this.estado.salvarDepois();
  }

  protected concentrada(): Magia | null {
    const id = this.m.concentrando;
    return id ? (this.m.conhecidas.find((mg) => mg.id === id) ?? null) : null;
  }

  protected encerrarConcentracao(): void {
    const mg = this.concentrada();
    this.m.concentrando = '';
    if (mg) {
      this.rolagens.mensagem(this.estado.nome, 'Concentração', `Encerrou ${mg.nome || 'a magia'}.`);
    }
    this.estado.salvarDepois();
  }

  /** O nível com que a carta mostra os números: o último conjurado ou o menor espaço livre (truque = 0). */
  protected nivelDaCarta(mg: Magia): number {
    if (mg.nivel === 0) return 0;
    const escolhido = this.nivelEscolhido();
    if (escolhido !== null && escolhido >= mg.nivel) return escolhido;
    const niveis = niveisParaConjurar(this.m.espacos, mg.nivel);
    return niveis.find((n) => livresDe(this.m.espacos[n - 1]) > 0) ?? mg.nivel;
  }

  protected efeito(mg: Magia) {
    return efeitoNoCartao(this.p, mg, this.nivelDaCarta(mg));
  }

  /** A cor escolhida para a magia, como valor de CSS; null = a cor de destaque do tema (pelo CSS). */
  /** A cor da magia como valor de CSS: a escolhida ou a da escola; null = a cor de destaque do tema (pelo CSS). */
  protected corDaMagia(mg: Magia): string | null {
    const cor = corDaMagiaOuEscola(mg.cor, mg.escola);
    return cor ? this.corDaCor(cor) : null;
  }

  /** A cor da escola, para a primeira bolinha do editor ("sem escolha"). */
  protected corDaEscola(mg: Magia): string {
    const cor = corDaMagiaOuEscola('', mg.escola);
    return cor ? this.corDaCor(cor) : 'var(--destaque)';
  }

  protected corDaCor(id: string): string {
    return corEscolhida(id, '--destaque');
  }

  protected iconeDoDano(expressao: string) {
    return iconeDoDado(dadoPrincipal(expressao));
  }

  /** "Ação", "Ação bônus" ou "Reação", para o símbolo do canto; vazio para tempos longos. */
  protected nomeDoTipo(mg: Magia): string {
    const tipo = tipoDaMagia(mg);
    return TIPOS_DE_ACAO.find((t) => t.id === tipo)?.nome ?? '';
  }

  protected subtitulo(mg: Magia): string {
    const escola = mg.escola.toLowerCase();
    if (mg.nivel === 0) return escola ? `Truque de ${escola}` : 'Truque';
    return `${mg.nivel}º nível${escola ? ', ' + escola : ''}`;
  }

  /** "+1d6 por nível acima" ou, nos truques, "+1d10 nos níveis 5, 11 e 17". */
  protected aumento(mg: Magia): string {
    const extra = mg.danoPorNivel.trim();
    if (!extra || !mg.dano.trim()) return '';
    return mg.nivel === 0 ? `+${extra} nos níveis 5, 11 e 17` : `+${extra} por nível acima`;
  }

  protected resumo(mg: Magia): string {
    return resumir(mg.resumo, mg.descricao, 160);
  }

  protected temDescricao(mg: Magia): boolean {
    return !!htmlParaTexto(mg.descricao);
  }

  protected tituloDoLadrilho(mg: Magia): string {
    const partes = [mg.nome || 'Sem nome', this.subtitulo(mg)];
    if (mg.nivel > 0 && !mg.preparada) partes.push('não preparada');
    return partes.join(' · ');
  }

  protected pedirNova(nivel: number | null): void {
    this.adicionando.set({ nivel });
  }

  /** Ids do catálogo das magias que a ficha já tem. */
  protected doCatalogo(): string[] {
    return this.m.conhecidas.map((mg) => mg.catalogo).filter(Boolean);
  }

  protected criarEmBranco(nivel: number | null, nome = ''): void {
    this.adicionando.set(null);
    this.nova(nivel ?? 1, nome);
  }

  protected escolherDoLivro(escolhida: MagiaDoLivro): void {
    const mg = magiaDoCatalogo(escolhida);
    this.m.conhecidas.push(mg);
    this.adicionando.set(null);
    this.selecionada.set(mg.id);
    this.nivelEscolhido.set(null);
    this.estado.salvarDepois();
  }

  protected nova(nivel = 1, nome = ''): void {
    const mg = magiaVazia(nivel);
    mg.nome = nome;
    this.m.conhecidas.push(mg);
    this.selecionada.set(mg.id);
    this.abrir(mg, true);
  }

  protected abrir(mg: Magia, editar = false): void {
    this.aberta.set(mg);
    this.editando.set(editar);
    this.confirmandoExclusao.set(false);
  }

  /** Uma magia nova fechada sem nada escrito não fica na lista. */
  protected fechar(): void {
    const mg = this.aberta();
    if (mg && !mg.nome.trim() && !mg.resumo.trim() && !htmlParaTexto(mg.descricao)) {
      this.remover(mg);
    }
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  protected excluir(): void {
    const mg = this.aberta();
    if (mg) this.remover(mg);
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  private remover(mg: Magia): void {
    this.m.conhecidas = this.m.conhecidas.filter((x) => x !== mg);
    if (this.selecionada() === mg.id) this.selecionada.set(null);
    if (this.m.concentrando === mg.id) this.m.concentrando = '';
  }

  /**
   * Truque não gasta espaço; magia de nível gasta um espaço do nível escolhido e avisa no painel. Magia de
   * concentração passa a ser a concentração do personagem (a anterior acaba, como nas regras).
   */
  protected conjurar(mg: Magia, nivel: number): void {
    const nome = mg.nome || 'magia sem nome';
    let texto: string;
    if (nivel === 0) {
      texto = 'Truque.';
    } else if (gastarEspaco(this.m.espacos, nivel)) {
      const acima = nivel > mg.nivel ? ` (acima do ${mg.nivel}º)` : '';
      const restam = livresDe(this.m.espacos[nivel - 1]);
      const sobra =
        restam === 0 ? 'Não sobrou nenhum.' : restam === 1 ? 'Sobrou 1.' : `Sobraram ${restam}.`;
      texto = `Usou um espaço de ${nivel}º nível${acima}. ${sobra}`;
    } else {
      return;
    }
    if (mg.concentracao) {
      const anterior = this.concentrada();
      this.m.concentrando = mg.id;
      texto +=
        anterior && anterior !== mg
          ? ` Concentrando nela (encerrou ${anterior.nome || 'a anterior'}).`
          : ' Concentrando nela.';
    }
    this.rolagens.mensagem(this.estado.nome, `Conjurou ${nome}`, texto);
    this.nivelEscolhido.set(nivel);
    this.estado.salvarDepois();
  }

  protected rolarAtaqueDeMagia(evento: MouseEvent, mg?: Magia): void {
    const bonus = ataqueDeMagia(this.p);
    if (bonus === null) return;
    const rotulo = mg ? `Acerto: ${mg.nome || 'magia'}` : 'Ataque de magia';
    // Com a magia, um 20 natural deixa o próximo dano dela crítico, como nas armas.
    this.rolagens.ataque(
      this.estado.nome,
      rotulo,
      bonus,
      evento,
      mg ? `magia:${mg.id}` : undefined,
    );
  }

  protected rolarDano(mg: Magia): void {
    const nivel = this.nivelDaCarta(mg);
    const expressao = danoDaMagia(this.p, mg, nivel);
    if (!expressao) return;
    const cura = mg.efeito === 'cura';
    const acima = mg.nivel > 0 && nivel > mg.nivel ? ` (${ROMANOS[nivel]})` : '';
    this.rolagens.dano(
      this.estado.nome,
      `${cura ? 'Cura' : 'Dano'}: ${mg.nome || 'magia'}${acima}`,
      expressao,
      cura ? 'cura' : mg.tipoDano,
      `magia:${mg.id}`,
    );
  }
}
