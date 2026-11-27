import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Personagem } from '../../modelos/personagem';
import {
  ARMADURAS,
  armaduraPorId,
  BONUS_DO_ESCUDO,
  NOMES_DOS_TIPOS,
  TipoDeArmadura,
} from '../../regras/armaduras';
import {
  bonusProficiencia,
  caBase,
  caDoPersonagem,
  caPadrao,
  formatarBonus,
  iniciativa,
} from '../../regras/calculos';
import {
  aplicarCura,
  aplicarDano,
  estadoDaVida,
  medidorDaVida,
  porcentagemDaVida,
  porcentagemTemporaria,
} from '../../regras/vida';
import { EstadoFicha } from '../../servicos/estado-ficha.service';
import { RolagensService } from '../../servicos/rolagens.service';

// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-cabecalho',
  imports: [FormsModule],
  host: {
    '(document:click)': 'fecharArmaduraFora($event)',
    '(document:keydown.escape)': 'armaduraAberta.set(false)',
  },
  templateUrl: './cabecalho.html',
})
export class Cabecalho {
  protected readonly estado = inject(EstadoFicha);
  protected readonly rolagens = inject(RolagensService);

  /** O retrato leva à aba Personagem, onde fica o link da imagem. */
  readonly abrirPersonagem = output<void>();

  protected readonly fmt = formatarBonus;
  protected readonly caPadrao = caPadrao;
  protected readonly caDoPersonagem = caDoPersonagem;
  protected readonly NOMES_DOS_TIPOS = NOMES_DOS_TIPOS;
  protected readonly TIPOS_DE_ARMADURA: readonly TipoDeArmadura[] = ['leve', 'media', 'pesada'];
  protected readonly armaduraAberta = signal(false);
  /** Editando a vida enquanto há temporários (aí o número grande mostra a soma). */
  protected readonly editandoAtual = signal(false);
  private readonly campoAtual = viewChild<ElementRef<HTMLInputElement>>('campoAtual');
  private readonly caBloco = viewChild<ElementRef<HTMLElement>>('caBloco');
  protected readonly iniciativa = iniciativa;
  protected readonly bonusProficiencia = bonusProficiencia;
  protected readonly porcentagemDaVida = porcentagemDaVida;
  protected readonly porcentagemTemporaria = porcentagemTemporaria;
  protected readonly estadoDaVida = estadoDaVida;
  protected readonly medidorDaVida = medidorDaVida;

  protected armadurasDoTipo(tipo: TipoDeArmadura) {
    return ARMADURAS.filter((a) => a.tipo === tipo);
  }

  protected nomeDaArmadura(): string {
    // Sem armadura: só o desenho, sem texto.
    if (this.p.ca !== null) return 'Defesa';
    return armaduraPorId(this.p.armadura)?.nome ?? '';
  }

  /** A conta da CA, para o título do escudo. */
  protected contaDaCa(): string {
    const p = this.p;
    const partes = [
      p.ca !== null
        ? `Defesa sem armadura ${p.ca}`
        : `${armaduraPorId(p.armadura)?.nome ?? 'Sem armadura (10 + Destreza)'}: ${caBase(p)}`,
    ];
    if (p.escudo) partes.push(`escudo +${BONUS_DO_ESCUDO}`);
    if (p.caEfeitos) partes.push(`efeitos ${formatarBonus(p.caEfeitos)}`);
    return partes.join(', ') + ` = ${caDoPersonagem(p)}`;
  }

  /** Fecha o painel da armadura ao clicar fora dele. */
  protected fecharArmaduraFora(evento: MouseEvent): void {
    const bloco = this.caBloco()?.nativeElement;
    if (this.armaduraAberta() && bloco && !evento.composedPath().includes(bloco))
      this.armaduraAberta.set(false);
  }

  /** A vida mais os temporários (o que o número grande mostra quando há temporários). */
  protected vidaComTemp(p: Personagem): number {
    return (p.pvAtual ?? p.pvMax ?? 0) + (p.pvTemp ?? 0);
  }

  protected editarAtual(): void {
    this.editandoAtual.set(true);
    setTimeout(() => this.campoAtual()?.nativeElement.focus());
  }

  /** Liga vantagem ou desvantagem para a próxima rolagem (clicar de novo desliga). */
  protected alternarModo(modo: 'vantagem' | 'desvantagem'): void {
    this.rolagens.modo.set(this.rolagens.modo() === modo ? 'normal' : modo);
  }

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected inicial(): string {
    return (this.p.nome.trim()[0] ?? '?').toUpperCase();
  }

  protected rolarIniciativa(evento: MouseEvent): void {
    this.rolagens.teste(this.estado.nome, 'Iniciativa', iniciativa(this.p), evento);
  }

  /** Dano ou cura pelo campo rápido; o resultado vai para o painel de rolagens. */
  protected mudarVida(tipo: 'dano' | 'cura', campo: HTMLInputElement): void {
    const quantidade = Math.floor(Number(campo.value));
    if (!(quantidade > 0)) {
      campo.focus();
      return;
    }
    if (tipo === 'dano') aplicarDano(this.p, quantidade);
    else aplicarCura(this.p, quantidade);
    campo.value = '';
    // Dano e cura não vão para o chat: só a vida da ficha muda.
  }
}
