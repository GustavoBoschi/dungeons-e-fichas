import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextoRicoCaixa } from '../../componentes/texto-rico-caixa';
import { Personagem } from '../../modelos/personagem';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { EstadoFicha } from '../../servicos/estado-ficha.service';

const PERSONALIDADE = [
  { id: 'tracos', nome: 'Traços de personalidade' },
  { id: 'ideais', nome: 'Ideais' },
  { id: 'ligacoes', nome: 'Ligações' },
  { id: 'defeitos', nome: 'Defeitos' },
] as const;

const FISICO = [
  { id: 'idade', nome: 'Idade' },
  { id: 'altura', nome: 'Altura' },
  { id: 'peso', nome: 'Peso' },
  { id: 'olhos', nome: 'Olhos' },
  { id: 'pele', nome: 'Pele' },
  { id: 'cabelos', nome: 'Cabelos' },
] as const;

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

  /** Qual dos quatro campos de personalidade a caixa alternante mostra (lembrado neste navegador). */
  protected readonly persona = signal(
    Math.min(3, Math.max(0, lerLocal<number>('fichas.personalidade') ?? 0)),
  );

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected get d(): Personagem['detalhes'] {
    return this.p.detalhes;
  }

  protected mudarPersona(passo: number): void {
    this.escolherPersona((this.persona() + passo + PERSONALIDADE.length) % PERSONALIDADE.length);
  }

  protected escolherPersona(i: number): void {
    this.persona.set(i);
    gravarLocal('fichas.personalidade', i);
  }
}
