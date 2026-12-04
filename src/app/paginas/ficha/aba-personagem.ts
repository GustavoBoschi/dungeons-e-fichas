import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { RecorteImagem } from '../../componentes/recorte-imagem';
import { TextoRicoCaixa } from '../../componentes/texto-rico-caixa';
import { Personagem } from '../../modelos/personagem';
import { problemaDoArquivo } from '../../regras/arquivo-de-imagem';
import { inicialDoNome, linhaDoPersonagem } from '../../regras/retrato';
import { EstadoFicha } from '../../servicos/estado-ficha.service';

/** As quatro partes da personalidade, cada uma com uma cor da paleta (o tom vem do tema). */
const PERSONALIDADE = [
  {
    id: 'tracos',
    nome: 'Traços',
    cor: corEscolhida('roxo', '--destaque'),
    dica: 'Como você age, fala e se comporta',
  },
  {
    id: 'ideais',
    nome: 'Ideais',
    cor: corEscolhida('dourado', '--destaque'),
    dica: 'No que você acredita',
  },
  {
    id: 'ligacoes',
    nome: 'Ligações',
    cor: corEscolhida('azul', '--destaque'),
    dica: 'Pessoas, lugares e coisas que importam',
  },
  {
    id: 'defeitos',
    nome: 'Defeitos',
    cor: corEscolhida('vermelho', '--destaque'),
    dica: 'Vícios, medos e fraquezas',
  },
] as const;

const FISICO = [
  { id: 'idade', nome: 'Idade' },
  { id: 'altura', nome: 'Altura' },
  { id: 'peso', nome: 'Peso' },
  { id: 'olhos', nome: 'Olhos' },
  { id: 'pele', nome: 'Pele' },
  { id: 'cabelos', nome: 'Cabelos' },
] as const;

/**
 * Aba Personagem como dossiê: à esquerda o retrato (imagem ou inicial), o nome e os dados físicos; à direita a
 * personalidade inteira à vista, a aparência e a história, os aliados e as outras características.
 */
// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-personagem',
  imports: [FormsModule, TextoRicoCaixa, RecorteImagem],
  templateUrl: './aba-personagem.html',
  host: { '(document:paste)': 'colar($event)' },
})
export class AbaPersonagem {
  protected readonly estado = inject(EstadoFicha);
  protected readonly PERSONALIDADE = PERSONALIDADE;
  protected readonly FISICO = FISICO;

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected get d(): Personagem['detalhes'] {
    return this.p.detalhes;
  }

  protected inicial(): string {
    return inicialDoNome(this.p.nome);
  }

  protected subtitulo(): string {
    return linhaDoPersonagem(this.p);
  }

  /** O arquivo escolhido, esperando o recorte. */
  protected readonly recortando = signal<Blob | null>(null);
  /** Para onde vai a imagem recortada: o retrato ou o símbolo dos aliados. */
  private alvoDaImagem: 'retrato' | 'simbolo' = 'retrato';
  protected readonly avisoDaImagem = signal('');
  protected readonly avisoDoSimbolo = signal('');
  protected readonly soltandoImagem = signal(false);

  protected escolherArquivo(
    campo: HTMLInputElement,
    alvo: 'retrato' | 'simbolo' = 'retrato',
  ): void {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (arquivo) this.receberArquivo(arquivo, alvo);
  }

  protected soltar(evento: DragEvent): void {
    evento.preventDefault();
    this.soltandoImagem.set(false);
    const arquivo = evento.dataTransfer?.files?.[0];
    if (arquivo) this.receberArquivo(arquivo);
  }

  protected arrastarPorCima(evento: DragEvent): void {
    if (!evento.dataTransfer?.types.includes('Files')) return;
    evento.preventDefault();
    this.soltandoImagem.set(true);
  }

  /** Ctrl+V com uma imagem copiada (texto colado num campo segue normal). */
  protected colar(evento: ClipboardEvent): void {
    if (this.estado.somenteLeitura()) return;
    const arquivo = [...(evento.clipboardData?.files ?? [])].find((f) =>
      f.type.startsWith('image/'),
    );
    if (!arquivo) return;
    evento.preventDefault();
    this.receberArquivo(arquivo);
  }

  private receberArquivo(arquivo: File, alvo: 'retrato' | 'simbolo' = 'retrato'): void {
    const problema = problemaDoArquivo(arquivo);
    (alvo === 'retrato' ? this.avisoDaImagem : this.avisoDoSimbolo).set(problema ?? '');
    if (problema) return;
    this.alvoDaImagem = alvo;
    this.recortando.set(arquivo);
  }

  protected usarImagem(dados: string): void {
    if (this.alvoDaImagem === 'simbolo') this.d.simboloImagem = dados;
    else this.d.aparenciaImagem = dados;
    this.recortando.set(null);
    this.estado.salvarDepois();
  }

  protected tirarImagem(alvo: 'retrato' | 'simbolo' = 'retrato'): void {
    if (alvo === 'simbolo') this.d.simboloImagem = '';
    else this.d.aparenciaImagem = '';
    this.estado.salvarDepois();
  }
}
