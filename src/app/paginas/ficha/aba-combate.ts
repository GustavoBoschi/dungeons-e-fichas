import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { iconeDoDado, IconeDado, TipoIconeDado } from '../../componentes/icone-dado';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { SeletorDano } from '../../componentes/seletor-dano';
import { SeletorTipoDano } from '../../componentes/seletor-tipo-dano';
import { Turno } from './turno';
import { Ataque, ataqueVazio, CORES_DAS_ROLAGENS, Personagem } from '../../modelos/personagem';
import { ATRIBUTOS } from '../../regras/atributos';
import { bonusDeAtaque, expressaoDeDano, formatarBonus, modDoAtaque } from '../../regras/calculos';
import { dadoPrincipal, interpretar } from '../../regras/dados';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-aba-combate',
  imports: [FormsModule, IconeDado, SeletorDano, SeletorTipoDano, Turno],
  templateUrl: './aba-combate.html',
})
export class AbaCombate {
  protected readonly estado = inject(EstadoFicha);
  private readonly rolagens = inject(RolagensService);

  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly CORES = CORES_DAS_ROLAGENS;
  protected readonly corEscolhida = corEscolhida;
  protected readonly TRES = [0, 1, 2];
  protected readonly fmt = formatarBonus;
  protected readonly bonusDeAtaque = bonusDeAtaque;
  protected readonly modDoAtaque = modDoAtaque;

  /** Ataque com as opções (atributo, proficiência...) abertas. */
  protected readonly ataqueAberto = signal<string | null>(null);

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected rolarAtaque(ataque: Ataque, evento: MouseEvent): void {
    this.rolagens.ataque(
      this.estado.nome,
      `Acerto: ${ataque.nome || 'ataque'}`,
      bonusDeAtaque(this.p, ataque),
      evento,
      ataque.id,
    );
  }

  protected rolarDano(ataque: Ataque): void {
    const dano = expressaoDeDano(this.p, ataque);
    if (!dano || this.danoInvalido(ataque)) return;
    this.rolagens.dano(
      this.estado.nome,
      `Dano: ${ataque.nome || 'ataque'}`,
      dano,
      ataque.tipo,
      ataque.id,
    );
  }

  protected rolarMorte(evento: MouseEvent): void {
    this.rolagens.teste(this.estado.nome, 'Teste contra a morte', 0, evento);
  }

  /** Clicar na bolinha marcada mais à direita desmarca; nas outras, marca até ela. */
  protected marcarMorte(tipo: 'sucessos' | 'fracassos', i: number): void {
    const atual = this.p.morte[tipo];
    this.p.morte[tipo] = i < atual ? i : i + 1;
  }

  protected adicionarAtaque(): void {
    const ataque = ataqueVazio();
    this.p.ataques.push(ataque);
    this.ataqueAberto.set(ataque.id);
  }

  protected removerAtaque(id: string): void {
    this.p.ataques = this.p.ataques.filter((a) => a.id !== id);
    this.ataqueAberto.set(null);
  }

  protected alternarAtaque(id: string): void {
    this.ataqueAberto.update((atual) => (atual === id ? null : id));
  }

  /** O ícone do botão de dano acompanha o primeiro dado digitado (1d8 → d8, 2d6+1d4 → d6). */
  protected iconeDoDano(ataque: Ataque): TipoIconeDado {
    return iconeDoDado(dadoPrincipal(ataque.dano));
  }

  protected danoInvalido(ataque: Ataque): boolean {
    return ataque.dano.trim() !== '' && interpretar(ataque.dano) === null;
  }

  protected tituloDoAtaque(ataque: Ataque): string {
    return `Rolar o acerto de ${ataque.nome || 'ataque'}: d20${formatarBonus(bonusDeAtaque(this.p, ataque))}`;
  }

  protected tituloDoDano(ataque: Ataque): string {
    const dano = expressaoDeDano(this.p, ataque);
    if (!dano) return 'Escolha os dados de dano';
    return `Rolar o dano: ${dano}${ataque.tipo ? ' ' + ataque.tipo : ''}. Depois de um 20 natural no acerto, sai crítico.`;
  }
}
