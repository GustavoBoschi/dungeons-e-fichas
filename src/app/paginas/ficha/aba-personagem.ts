import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { TextoRicoCaixa } from '../../componentes/texto-rico-caixa';
import { Personagem } from '../../modelos/personagem';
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
  imports: [FormsModule, TextoRicoCaixa],
  templateUrl: './aba-personagem.html',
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
}
