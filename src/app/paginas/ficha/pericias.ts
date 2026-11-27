import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Personagem } from '../../modelos/personagem';
import { abrevDe, InfoPericia, PERICIAS, PericiaId } from '../../regras/atributos';
import { formatarBonus, pericia } from '../../regras/calculos';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

const NIVEIS = ['Sem proficiência', 'Proficiente', 'Especialista (dobra o bônus)'];

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-pericias',
  imports: [FormsModule],
  host: { class: 'cartao pericias' },
  template: `
    <h2 class="cartao-titulo">Perícias</h2>
    @if (estado.modoAjustes()) {
      <label class="opcao-ajuste">
        <input type="checkbox" [(ngModel)]="p.meiaProficiencia" />
        Meia proficiência nos testes sem proficiência
      </label>
    }
    <ul class="lista-pericias">
      @for (info of PERICIAS; track info.id) {
        <li
          class="pericia"
          [attr.data-atributo]="info.atributo"
          [class.proficiente]="p.pericias[info.id].nivel >= 1"
        >
          <button
            type="button"
            class="bolinha"
            [class.prof]="p.pericias[info.id].nivel >= 1"
            [class.especialista]="p.pericias[info.id].nivel === 2"
            (click)="alternar(info.id)"
            [title]="info.nome + ': ' + NIVEIS[p.pericias[info.id].nivel] + ' (clique para mudar)'"
          ></button>
          <span class="abrev">{{ abrevDe(info.atributo) }}</span>
          <button type="button" class="pericia-nome rolavel" (click)="rolar(info, $event)">
            {{ info.nome }}
          </button>
          @if (estado.modoAjustes()) {
            <input
              class="ajuste"
              type="number"
              [(ngModel)]="p.pericias[info.id].ajuste"
              [title]="'Ajuste manual: ' + info.nome"
            />
          }
          <button
            type="button"
            class="pericia-valor rolavel"
            (click)="rolar(info, $event)"
            [title]="'Rolar ' + info.nome"
          >
            {{ fmt(pericia(p, info.id)) }}
          </button>
        </li>
      }
    </ul>
  `,
})
export class Pericias {
  protected readonly estado = inject(EstadoFicha);
  private readonly rolagens = inject(RolagensService);
  protected readonly PERICIAS = PERICIAS;
  protected readonly NIVEIS = NIVEIS;
  protected readonly fmt = formatarBonus;
  protected readonly abrevDe = abrevDe;
  protected readonly pericia = pericia;

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected rolar(info: InfoPericia, evento: MouseEvent): void {
    this.rolagens.teste(this.estado.nome, info.nome, pericia(this.p, info.id), evento);
  }

  /** Sem proficiência → proficiente → especialista → sem proficiência. */
  protected alternar(id: PericiaId): void {
    const estado = this.p.pericias[id];
    estado.nivel = estado.nivel === 0 ? 1 : estado.nivel === 1 ? 2 : 0;
  }
}
