import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { Personagem } from '../modelos/personagem';
import { descansoCurto, descansoLongo } from '../regras/descanso';
import { mesclarEdicoes } from '../regras/mesclar';
import { gravarLocal } from './armazenamento';
import { FichasService } from './fichas.service';
import { Cancelar, FichaRemota, NuvemService } from './nuvem.service';
import { RolagensService } from './rolagens.service';

const ESPERA_PARA_SALVAR_MS = 500;
/** A última ficha da pessoa aberta neste navegador: a tela inicial a oferece para continuar. */
export const CHAVE_ULTIMA_FICHA = 'fichas.ultimaFicha';

/** O conteúdo da ficha, sem a hora da gravação: serve para saber se algo mudou de verdade. */
function assinatura(p: Personagem): string {
  return JSON.stringify({ ...p, atualizadoEm: 0 });
}

export type SituacaoFicha = 'carregando' | 'pronta' | 'ausente';

/**
 * Estado da ficha aberta, compartilhado pelas páginas dela (fornecido pela página Ficha).
 * Os campos alteram o objeto direto; `salvarDepois` grava meio segundo depois da última mudança.
 *
 * Com a nuvem, a ficha fica ao vivo: o que o jogador ou o mestre mudar em outra tela aparece aqui.
 * Se a mudança de fora chega enquanto há edição daqui esperando para ser gravada, as duas se juntam campo a
 * campo (`mesclarEdicoes`); no mesmo campo, vence quem gravar por último.
 *
 * A versão de fora é copiada para dentro do mesmo objeto: modais e campos abertos continuam ligados à ficha.
 */
@Injectable()
export class EstadoFicha {
  private readonly fichas = inject(FichasService);
  private readonly rolagens = inject(RolagensService);
  readonly nuvem = inject(NuvemService);
  private espera: ReturnType<typeof setTimeout> | undefined;
  private pararDeOuvir: Cancelar | undefined;
  /** A última versão gravada ou recebida (sem a hora): clique sem mudança não vira gravação, e é a base da mescla. */
  private gravada = '';

  // Sem comparação: o objeto é alterado no lugar e precisa avisar a tela mesmo sendo o mesmo.
  readonly personagem = signal<Personagem | null>(null, { equal: () => false });
  readonly situacao = signal<SituacaoFicha>('carregando');
  /** Mostra os campos de ajuste manual ao lado dos valores calculados. */
  readonly modoAjustes = signal(false);
  /** Mesa em que o mestre pôs esta ficha (null = nenhuma): libera as câmeras para o jogador. */
  readonly mesaDaFicha = signal<string | null>(null);
  /** Momento da última mudança vinda de outra tela (para o aviso discreto na barra). */
  readonly mudouFora = signal(0);
  /** O id da ficha aberta. */
  private readonly idAberto = signal('');
  /** A ficha aberta (o id), só para ler. */
  readonly fichaAberta = this.idAberto.asReadonly();
  /**
   * A ficha é de outra pessoa (não está entre as fichas da conta): só dá para ver. Nada é gravado, os campos não
   * mudam e ninguém rola nela. As regras do banco garantem o mesmo do lado do servidor.
   */
  readonly somenteLeitura = computed(
    () =>
      this.nuvem.ativa &&
      !!this.idAberto() &&
      !this.fichas.fichas().some((p) => p.id === this.idAberto()),
  );

  constructor() {
    effect(() => this.rolagens.visitante.set(this.somenteLeitura()));
    // Fechar a aba dentro da espera não pode perder a última mudança.
    const aoSair = () => this.salvarAgora();
    window.addEventListener('pagehide', aoSair);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('pagehide', aoSair);
      this.salvarAgora();
      this.pararDeOuvir?.();
      this.rolagens.fecharFicha();
      this.rolagens.visitante.set(false);
    });
  }

  get nome(): string {
    return this.personagem()?.nome || 'Sem nome';
  }

  /** `peloMestre`: aberta pela mesa (não conta como a última ficha da pessoa). */
  carregar(id: string, peloMestre = false): void {
    this.salvarAgora();
    this.pararDeOuvir?.();
    this.pararDeOuvir = undefined;

    this.idAberto.set(id);
    const local = this.fichas.obter(id) ?? null;
    // Só as fichas da pessoa contam como "de onde parou" (a do jogador aberta pelo mestre, não).
    if (local && !peloMestre) gravarLocal(CHAVE_ULTIMA_FICHA, id);
    this.personagem.set(local);
    this.mesaDaFicha.set(null);
    this.gravada = local ? assinatura(local) : '';
    this.situacao.set(local ? 'pronta' : this.nuvem.ativa ? 'carregando' : 'ausente');
    this.rolagens.abrirFicha(id);

    if (this.nuvem.ativa) {
      this.pararDeOuvir = this.fichas.observar(id, (remota) => this.receber(id, remota));
    }
  }

  private receber(id: string, remota: FichaRemota | null): void {
    if (remota === null) {
      const local = this.fichas.obter(id);
      // Ficha criada antes de ligar a nuvem: sobe agora, e o link dela passa a funcionar.
      if (local) this.fichas.publicar(local);
      else this.situacao.set('ausente');
      return;
    }
    this.mesaDaFicha.set(remota.mesa);
    this.rolagens.acompanharMesa(remota.mesa);
    if (remota.daSessao) return;
    const nova = remota.personagem;
    const atual = this.personagem();
    if (!atual || atual.id !== nova.id) {
      this.gravada = assinatura(nova);
      this.personagem.set(nova);
      this.situacao.set('pronta');
      return;
    }
    // Há edição daqui ainda não gravada: junta com a de fora; a gravação agendada leva o resultado.
    const pendente = this.espera !== undefined && assinatura(atual) !== this.gravada;
    const resultado = pendente
      ? mesclarEdicoes(JSON.parse(this.gravada) as Personagem, atual, nova)
      : nova;
    this.gravada = assinatura(nova);
    if (assinatura(atual) === assinatura(resultado)) return;
    Object.assign(atual, resultado);
    this.personagem.set(atual);
    if (!pendente) this.fichas.atualizarLocal(atual);
    this.mudouFora.set(Date.now());
  }

  salvarDepois(): void {
    if (!this.personagem() || this.somenteLeitura()) return;
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.salvarAgora(), ESPERA_PARA_SALVAR_MS);
  }

  salvarAgora(): void {
    if (this.espera === undefined) return;
    if (this.somenteLeitura()) {
      clearTimeout(this.espera);
      this.espera = undefined;
      return;
    }
    clearTimeout(this.espera);
    this.espera = undefined;
    const p = this.personagem();
    if (!p) return;
    const atual = assinatura(p);
    if (atual === this.gravada) return;
    this.gravada = atual;
    this.fichas.salvar(p);
  }

  /** Garante que a ficha aberta está na nuvem (antes de copiar o link). */
  publicar(): void {
    const p = this.personagem();
    if (p) this.fichas.publicar(p);
  }

  /** Aplica o descanso e registra no painel de rolagens o que voltou. */
  descansar(tipo: 'curto' | 'longo'): void {
    const p = this.personagem();
    if (!p || this.somenteLeitura()) return;
    if (tipo === 'curto') {
      const recuperadas = descansoCurto(p);
      this.rolagens.mensagem(
        this.nome,
        'Descanso curto',
        recuperadas.length
          ? `Recuperou: ${recuperadas.join(', ')}.`
          : 'Nenhuma habilidade de descanso curto para recuperar.',
      );
    } else {
      descansoLongo(p);
      this.rolagens.mensagem(
        this.nome,
        'Descanso longo',
        'PV, espaços de magia e usos de habilidades restaurados.',
      );
    }
    this.salvarDepois();
  }
}
