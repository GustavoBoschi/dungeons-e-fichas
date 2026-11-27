import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Personagem } from '../../modelos/personagem';
import { ATRIBUTOS, Atributo, InfoAtributo } from '../../regras/atributos';
import { formatarBonus, modDe, salvaguarda, testeDeAtributo } from '../../regras/calculos';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

/** Os seis atributos lado a lado; cada um com o seu teste de resistência embaixo. */
// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-atributos',
  imports: [FormsModule],
  template: `
    <section class="atributos" aria-label="Atributos">
      @for (a of ATRIBUTOS; track a.id) {
        <div class="atributo" [attr.data-atributo]="a.id">
          <span class="atributo-nome">{{ a.nome }}</span>
          <button
            type="button"
            class="atributo-mod rolavel"
            (click)="rolarAtributo(a, $event)"
            [title]="'Rolar teste de ' + a.nome"
          >
            {{ fmt(modDe(p, a.id)) }}
          </button>
          <input
            class="atributo-valor"
            type="number"
            min="1"
            max="30"
            [(ngModel)]="p.atributos[a.id]"
            [attr.aria-label]="'Valor de ' + a.nome"
          />
          <div class="atributo-resistencia" [class.proficiente]="p.salvaguardas[a.id].proficiente">
            <button
              type="button"
              class="bolinha"
              [class.prof]="p.salvaguardas[a.id].proficiente"
              [attr.aria-pressed]="p.salvaguardas[a.id].proficiente"
              (click)="alternar(a.id)"
              [title]="'Proficiência na resistência de ' + a.nome"
            ></button>
            <button
              type="button"
              class="resistencia-botao rolavel"
              (click)="rolarResistencia(a, $event)"
              [title]="'Rolar resistência de ' + a.nome"
            >
              <span>Resistência</span>
              <strong>{{ fmt(salvaguarda(p, a.id)) }}</strong>
            </button>
            @if (estado.modoAjustes()) {
              <input
                class="ajuste"
                type="number"
                [(ngModel)]="p.salvaguardas[a.id].ajuste"
                [title]="'Ajuste manual: resistência de ' + a.nome"
              />
            }
          </div>
        </div>
      }
    </section>
  `,
})
export class Atributos {
  protected readonly estado = inject(EstadoFicha);
  private readonly rolagens = inject(RolagensService);
  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly fmt = formatarBonus;
  protected readonly modDe = modDe;
  protected readonly salvaguarda = salvaguarda;

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected rolarAtributo(a: InfoAtributo, evento: MouseEvent): void {
    this.rolagens.teste(
      this.estado.nome,
      `Teste de ${a.nome}`,
      testeDeAtributo(this.p, a.id),
      evento,
    );
  }

  protected rolarResistencia(a: InfoAtributo, evento: MouseEvent): void {
    this.rolagens.teste(
      this.estado.nome,
      `Resistência de ${a.nome}`,
      salvaguarda(this.p, a.id),
      evento,
    );
  }

  protected alternar(id: Atributo): void {
    this.p.salvaguardas[id].proficiente = !this.p.salvaguardas[id].proficiente;
  }
}
