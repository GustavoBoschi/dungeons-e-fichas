import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Personagem } from '../../modelos/personagem';
import { EstadoFicha } from '../../servicos/estado-ficha.service';

const MOEDAS: readonly { id: keyof Personagem['moedas']; nome: string; titulo: string }[] = [
  { id: 'pc', nome: 'PC', titulo: 'Peças de cobre' },
  { id: 'pp', nome: 'PP', titulo: 'Peças de prata' },
  { id: 'pe', nome: 'PE', titulo: 'Peças de electro' },
  { id: 'po', nome: 'PO', titulo: 'Peças de ouro' },
  { id: 'pl', nome: 'PL', titulo: 'Peças de platina' },
];

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-inventario',
  imports: [FormsModule],
  template: `
    <div class="aba-conteudo">
      <section class="secao">
        <div class="secao-topo"><h3>Moedas</h3></div>
        <div class="moedas">
          @for (m of MOEDAS; track m.id) {
            <label class="moeda" [attr.data-moeda]="m.id" [title]="m.titulo">
              <input
                type="number"
                min="0"
                [(ngModel)]="p.moedas[m.id]"
                placeholder="0"
                [attr.aria-label]="m.titulo"
              />
              <span>{{ m.nome }}</span>
            </label>
          }
        </div>
      </section>
      <div class="secoes-lado secoes-lado-2">
        <label class="secao campo-bloco">
          <span class="secao-titulo">Equipamento</span>
          <textarea
            class="texto-alto"
            [(ngModel)]="p.equipamento"
            placeholder="Armas, armadura, mochila, ferramentas…"
          ></textarea>
        </label>
        <label class="secao campo-bloco">
          <span class="secao-titulo">Tesouro</span>
          <textarea
            class="texto-alto"
            [(ngModel)]="p.detalhes.tesouro"
            placeholder="Joias, itens mágicos, cartas de crédito…"
          ></textarea>
        </label>
      </div>
    </div>
  `,
})
export class AbaInventario {
  protected readonly estado = inject(EstadoFicha);
  protected readonly MOEDAS = MOEDAS;

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }
}
