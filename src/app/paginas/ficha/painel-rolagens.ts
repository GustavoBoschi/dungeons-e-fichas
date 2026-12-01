import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ItemRolagem } from '../../componentes/item-rolagem';
import { CORES_DAS_ROLAGENS } from '../../modelos/personagem';
import { SeletorCor } from '../../componentes/seletor-cor';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

@Component({
  selector: 'app-painel-rolagens',
  imports: [ItemRolagem, SeletorCor],
  templateUrl: './painel-rolagens.html',
})
export class PainelRolagens {
  /** Nome usado nas rolagens livres. */
  readonly personagem = input('');
  /** Só o mestre (ficha aberta pela mesa) pode limpar o chat. */
  readonly podeLimpar = input(false);
  readonly fechar = output<void>();

  protected readonly rolagens = inject(RolagensService);
  private readonly estado = inject(EstadoFicha);
  protected readonly CORES = CORES_DAS_ROLAGENS;
  protected readonly corAtual = computed(() => this.estado.personagem()?.corRolagens ?? '');
  protected readonly invalida = signal(false);
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  constructor() {
    // A cor da ficha aberta vai em cada rolagem.
    effect(() => this.rolagens.cor.set(this.corAtual()));
    // Cada rolagem nova leva a lista até o fim.
    effect(() => {
      this.rolagens.lista();
      const el = this.lista()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });
  }

  protected nomeDaCor(id: string): string {
    return CORES_DAS_ROLAGENS.find((c) => c.id === id)?.nome ?? id;
  }

  /** Só com as rolagens desativadas: ativas, a cor fica travada. */
  protected escolherCor(cor: string): void {
    const p = this.estado.personagem();
    if (!p || this.rolagens.ativas()) return;
    p.corRolagens = p.corRolagens === cor ? '' : cor;
    this.estado.personagem.set(p);
    this.estado.salvarDepois();
  }

  protected rolarLivre(campo: HTMLInputElement): void {
    const ok = this.rolagens.livre(this.personagem() || 'Sem nome', campo.value);
    this.invalida.set(!ok);
    if (ok) campo.value = '';
  }
}
