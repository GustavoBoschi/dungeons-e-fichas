import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EditorRico } from '../../componentes/editor-rico';
import { Modal } from '../../componentes/modal';
import { EspacoMagia, Magia, magiaVazia, Personagem } from '../../modelos/personagem';
import { ATRIBUTOS } from '../../regras/atributos';
import { ataqueDeMagia, cdDeMagia, formatarBonus } from '../../regras/calculos';
import {
  ESCOLAS,
  gastarEspaco,
  livresDe,
  niveisParaConjurar,
  nomeDoNivel,
  ordenarMagias,
  ROMANOS,
  totalDe,
} from '../../regras/magias';
import { htmlParaTexto, resumir } from '../../regras/texto-rico';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

const NIVEIS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-magias',
  imports: [FormsModule, Modal, EditorRico],
  templateUrl: './aba-magias.html',
})
export class AbaMagias {
  protected readonly estado = inject(EstadoFicha);
  private readonly rolagens = inject(RolagensService);

  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly ESCOLAS = ESCOLAS;
  protected readonly ROMANOS = ROMANOS;
  protected readonly NIVEIS = NIVEIS;
  protected readonly fmt = formatarBonus;
  protected readonly cdDeMagia = cdDeMagia;
  protected readonly ataqueDeMagia = ataqueDeMagia;
  protected readonly nomeDoNivel = nomeDoNivel;
  protected readonly livresDe = livresDe;
  protected readonly totalDe = totalDe;
  protected readonly niveisParaConjurar = niveisParaConjurar;

  /** Mostra os campos de quantidade de espaços por nível. */
  protected readonly configurando = signal(false);
  protected readonly soPreparadas = signal(false);
  protected readonly aberta = signal<Magia | null>(null);
  protected readonly editando = signal(false);
  protected readonly confirmandoExclusao = signal(false);

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected get m(): Personagem['magias'] {
    return this.p.magias;
  }

  /** Níveis com espaços; configurando, todos os nove. */
  protected niveisVisiveis(): number[] {
    return NIVEIS.slice(1).filter((n) => this.configurando() || totalDe(this.m.espacos[n - 1]) > 0);
  }

  protected gemas(e: EspacoMagia): number[] {
    return Array.from({ length: totalDe(e) }, (_, i) => i);
  }

  /** Clicar numa gema acesa gasta até ela; numa apagada, recupera até ela. */
  protected clicarGema(e: EspacoMagia, i: number): void {
    const livres = livresDe(e);
    e.usados = totalDe(e) - (i < livres ? i : i + 1);
  }

  protected grupos(): { nivel: number; magias: Magia[] }[] {
    const lista = ordenarMagias(this.m.conhecidas).filter(
      (mg) => !this.soPreparadas() || mg.preparada,
    );
    const grupos: { nivel: number; magias: Magia[] }[] = [];
    for (const mg of lista) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.nivel === mg.nivel) ultimo.magias.push(mg);
      else grupos.push({ nivel: mg.nivel, magias: [mg] });
    }
    return grupos;
  }

  protected resumo(mg: Magia): string {
    return resumir(mg.resumo, mg.descricao, 90);
  }

  protected nova(): void {
    const mg = magiaVazia(1);
    this.m.conhecidas.push(mg);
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
      this.m.conhecidas = this.m.conhecidas.filter((x) => x !== mg);
    }
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  protected excluir(): void {
    const mg = this.aberta();
    this.m.conhecidas = this.m.conhecidas.filter((x) => x !== mg);
    this.aberta.set(null);
    this.estado.salvarDepois();
  }

  /** Truque não gasta espaço; magia de nível gasta um espaço do nível escolhido e avisa no painel. */
  protected conjurar(mg: Magia, nivel: number): void {
    const nome = mg.nome || 'magia sem nome';
    if (nivel === 0) {
      this.rolagens.mensagem(this.estado.nome, `Conjurou ${nome}`, 'Truque');
    } else if (gastarEspaco(this.m.espacos, nivel)) {
      const acima = nivel > mg.nivel ? ` (acima do ${mg.nivel}º)` : '';
      const restam = livresDe(this.m.espacos[nivel - 1]);
      this.rolagens.mensagem(
        this.estado.nome,
        `Conjurou ${nome}`,
        `Usou um espaço de ${nivel}º nível${acima}. ${restam === 0 ? 'Não sobrou nenhum.' : restam === 1 ? 'Sobrou 1.' : 'Sobraram ' + restam + '.'}`,
      );
    }
    this.estado.salvarDepois();
  }

  protected rolarAtaqueDeMagia(evento: MouseEvent): void {
    const bonus = ataqueDeMagia(this.p);
    if (bonus === null) return;
    this.rolagens.teste(this.estado.nome, 'Ataque de magia', bonus, evento);
  }
}
