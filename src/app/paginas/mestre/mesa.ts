import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { Cameras, FluxoVideo } from '../../componentes/cameras';
import { corDoPersonagem } from '../../componentes/cor-do-personagem';
import { ChatRolagens } from '../../componentes/chat-rolagens';
import { Combate, PersonagemNoCombate } from '../../componentes/combate';
import { Iniciativa, NaIniciativa } from '../../componentes/iniciativa';
import { FocoNaJanela, JanelaInimigos } from '../../componentes/janela-inimigos';
import { travarSelecao } from '../../componentes/janela-movel';
import { Inimigo } from '../../modelos/inimigo';
import { Personagem } from '../../modelos/personagem';
import { caDoPersonagem, cdDeMagia, percepcaoPassiva } from '../../regras/calculos';
import { linkDoConvite } from '../../regras/links';
import { inicialDoNome } from '../../regras/retrato';
import {
  estadoDaVida,
  porcentagemDaVida,
  porcentagemTemporaria,
  textoDaVida,
} from '../../regras/vida';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { ChamadaService, Participante } from '../../servicos/chamada.service';
import { ContaService } from '../../servicos/conta.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota, NuvemService } from '../../servicos/nuvem.service';
import { Rolagem } from '../../servicos/rolagens.service';

/**
 * Palco (a câmera de cada jogador com a ficha embaixo), Escudo (cartões grandes, câmeras numa faixa) ou Combate (só o
 * mestre: os inimigos em jogo e a vez de cada um).
 */
type Vista = 'palco' | 'escudo' | 'combate';
const VISTAS: readonly Vista[] = ['palco', 'escudo', 'combate'];
const CHAVE_LARGURA = 'fichas.mensagensLargura';
const LARGURA_MINIMA = 280;
const CHAVE_VISTA = 'fichas.mesaVista';
const CHAVE_CAMERAS_NO_COMBATE = 'fichas.camerasNoCombate';

/** Mensagens mostradas de uma vez: as mais recentes de todas as fichas juntas. */
const MAX_MENSAGENS = 200;

interface Observada {
  ficha: Cancelar;
  rolagens: Cancelar;
}

/**
 * A mesa do mestre: as fichas dos jogadores ao vivo (vida, CA, percepção) e as mensagens de todas elas (rolagens,
 * magias, descansos, dano). Dois jeitos de ver: **Palco** (padrão), em que o mestre e cada jogador são um lugar do
 * mesmo tamanho, com a câmera em cima (a do jogador vem pela ficha por onde ele entrou na chamada) e a ficha embaixo,
 * e **Escudo**, com os cartões grandes e as câmeras numa faixa. Cada ficha abre para edição ao vivo pela própria
 * página da ficha; a mesa não muda a ficha.
 */
@Component({
  selector: 'app-mesa',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    Casca,
    ChatRolagens,
    Cameras,
    FluxoVideo,
    Iniciativa,
    JanelaInimigos,
    Combate,
  ],
  templateUrl: './mesa.html',
})
export class MesaPagina {
  /** Vem da rota `mestre/mesa/:id`. */
  readonly id = input.required<string>();

  protected readonly nuvem = inject(NuvemService);
  private readonly mesas = inject(MesasService);
  private readonly fichasService = inject(FichasService);

  /** undefined = carregando; null = não existe. */
  protected readonly mesa = signal<MesaRemota | null | undefined>(undefined);
  /** Por id: undefined = carregando; null = a ficha foi excluída ou o link está errado. */
  protected readonly fichas = signal<Record<string, Personagem | null | undefined>>({});
  private readonly rolagens = signal<Record<string, Rolagem[]>>({});
  /** Id da ficha cujas mensagens aparecem; '' = todas. */
  protected readonly filtro = signal('');
  protected readonly confirmando = signal<string | null>(null);
  protected readonly conviteCopiado = signal(false);
  protected readonly linkDoConvite = linkDoConvite;
  protected readonly vista = signal<Vista>(
    VISTAS.find((v) => v === lerLocal<Vista>(CHAVE_VISTA)) ?? 'palco',
  );
  /**
   * A faixa das câmeras à mostra no Combate (vem escondida). Escondida, ela continua montada: sem nenhuma tela das
   * câmeras, o mestre sairia da chamada.
   */
  protected readonly camerasNoCombate = signal(
    lerLocal<boolean>(CHAVE_CAMERAS_NO_COMBATE) ?? false,
  );
  /** A largura das mensagens da mesa, em px; a borda esquerda delas muda. */
  protected readonly larguraDasMensagens = signal(lerLocal<number>(CHAVE_LARGURA) ?? 380);
  /** O link do convite à mostra (quando o navegador não deixa copiar). */
  protected readonly conviteManual = signal(false);
  protected readonly chamada = inject(ChamadaService);
  private readonly conta = inject(ContaService);
  /**
   * Quem abriu é o mestre desta mesa (a conta dona dela). Os jogadores veem a mesma mesa, só para ver: sem
   * renomear, convidar nem tirar fichas.
   */
  protected readonly souMestre = computed(() => {
    const m = this.mesa();
    if (!m) return false;
    if (m.dono) return m.dono === this.conta.usuario()?.uid;
    return this.mesas.conhecidas().some((x) => x.id === m.id);
  });
  /** A ficha desta conta que está na mesa (é por ela que o jogador entra na chamada). */
  protected readonly minhaFicha = computed(() => {
    const ids = this.mesa()?.fichas ?? [];
    return this.fichasService.fichas().find((p) => ids.includes(p.id)) ?? null;
  });
  /** Mensagens até este momento ficam escondidas nesta mesa (o "Limpar" do mestre, só na vista dele). */
  private readonly limpoAte = signal(0);
  /** As fichas da mesa para a iniciativa (as que já carregaram, com o nome). */
  protected readonly participantes = computed<NaIniciativa[]>(() => {
    const fichas = this.fichas();
    return (this.mesa()?.fichas ?? []).flatMap((id) =>
      fichas[id] ? [{ id, nome: fichas[id]!.nome || 'Sem nome' }] : [],
    );
  });
  /** As fichas da mesa que são desta conta: só essas linhas da iniciativa o jogador edita. */
  protected readonly editaveis = computed(() => {
    const ids = new Set(this.mesa()?.fichas ?? []);
    return new Set(
      this.fichasService
        .fichas()
        .filter((p) => ids.has(p.id))
        .map((p) => p.id),
    );
  });
  /** Os inimigos da mesa (só o mestre os ouve: as regras não deixam os jogadores lerem). */
  protected readonly inimigos = signal<Inimigo[]>([]);
  /** A janela dos inimigos (só o mestre) aberta. */
  protected readonly inimigosAbertos = signal(false);
  /** A ficha que o combate pediu para abrir na janela dos inimigos. */
  protected readonly focoNaJanela = signal<FocoNaJanela | null>(null);
  private pararInimigos: Cancelar | undefined;

  /** A vista à mostra: quem não é o mestre nunca fica no Combate (nem se o navegador lembrar dele). */
  protected readonly vistaAtual = computed<Vista>(() =>
    this.vista() === 'combate' && !this.souMestre() ? 'palco' : this.vista(),
  );
  /** Os personagens como o combate os mostra: o nome, a vida, a cor, a CA e o retrato deles. */
  protected readonly noCombate = computed<PersonagemNoCombate[]>(() => {
    const fichas = this.fichas();
    return (this.mesa()?.fichas ?? []).flatMap((id) => {
      const p = fichas[id];
      return p
        ? [
            {
              id,
              nome: p.nome || 'Sem nome',
              vida: textoDaVida(p),
              porcentagem: porcentagemDaVida(p),
              cor: this.corDe(p),
              ca: caDoPersonagem(p),
              imagem: p.detalhes.aparenciaImagem,
            },
          ]
        : [];
    });
  });

  protected readonly mensagens = computed(() => {
    const filtro = this.filtro();
    const porFicha = this.rolagens();
    const todas = filtro ? (porFicha[filtro] ?? []) : Object.values(porFicha).flat();
    const desde = this.limpoAte();
    return [...todas]
      .filter((r) => r.quando > desde)
      .sort((a, b) => a.quando - b.quando)
      .slice(-MAX_MENSAGENS);
  });

  protected readonly porcentagemDaVida = porcentagemDaVida;
  protected readonly porcentagemTemporaria = porcentagemTemporaria;
  protected readonly estadoDaVida = estadoDaVida;
  protected readonly percepcaoPassiva = percepcaoPassiva;
  protected readonly caDoPersonagem = caDoPersonagem;
  protected readonly cdDeMagia = cdDeMagia;
  protected readonly inicial = inicialDoNome;

  /** A cor que o personagem usa no chat (a da rolagem mais recente dele), para o botão do filtro. */
  protected corNoChat(fichaId: string): string {
    const lista = this.rolagens()[fichaId] ?? [];
    for (let i = lista.length - 1; i >= 0; i--) if (lista[i].cor) return lista[i].cor!;
    return '';
  }

  /** O mestre na chamada: pela conta dona da mesa (ou, nesta tela do mestre, ele mesmo). */
  protected readonly cameraDoMestre = computed(() => {
    const dono = this.mesa()?.dono;
    const todos = this.chamada.participantes();
    return (
      (dono ? todos.find((c) => c.uid === dono) : undefined) ??
      (this.souMestre() ? todos.find((c) => c.local) : undefined)
    );
  });

  /** Quem está na chamada sem ficha desta mesa e não é o mestre (alguém que entrou por outra ficha). */
  protected readonly semFicha = computed(() => {
    const fichas = this.mesa()?.fichas ?? [];
    const mestre = this.cameraDoMestre();
    return this.chamada.participantes().filter((c) => c !== mestre && !fichas.includes(c.ficha));
  });

  /** O mestre na chamada (o primeiro lugar do palco). */
  protected readonly eu = computed(() => this.chamada.participantes().find((c) => c.local));
  /** O painel de câmeras escondido do palco, que vai para a janela à parte ao desencaixar. */
  protected readonly camerasJanela = viewChild<Cameras>('painelDaJanela');
  protected readonly podeDesencaixar = true;

  private pararMesa: Cancelar | undefined;
  private readonly observadas = new Map<string, Observada>();

  constructor() {
    const titulo = inject(Title);

    // Trocar de mesa (mesma página, outro id) recomeça do zero.
    effect(() => {
      const id = this.id();
      untracked(() => this.abrirMesa(id));
    });

    // Acompanha as fichas que entram e saem da mesa.
    effect(() => {
      const ids = this.mesa()?.fichas ?? [];
      untracked(() => this.sincronizarFichas(ids));
    });

    effect(() => {
      const m = this.mesa();
      titulo.setTitle(m?.nome ? `${m.nome} | Mesa` : 'Mesa | Dungeons & Fichas');
    });

    // Só o mestre ouve os inimigos.
    effect(() => {
      const m = this.mesa();
      const mestre = this.souMestre();
      this.pararInimigos?.();
      this.pararInimigos = undefined;
      this.inimigos.set([]);
      if (m && mestre) {
        this.pararInimigos = this.nuvem.observarInimigos(m.id, (l) => this.inimigos.set(l));
      }
    });
    inject(DestroyRef).onDestroy(() => this.pararInimigos?.());

    // A mesa é uma tela de câmeras: a chamada continua enquanto ela estiver aberta.
    const cancelarRegistro = this.chamada.registrarTela();
    inject(DestroyRef).onDestroy(() => {
      this.fecharTudo();
      cancelarRegistro();
    });
  }

  protected limparMensagens(): void {
    const agora = Date.now();
    this.limpoAte.set(agora);
    gravarLocal(`fichas.mesaLimpa.${this.id()}`, agora);
  }

  private abrirMesa(id: string): void {
    this.fecharTudo();
    this.limpoAte.set(lerLocal<number>(`fichas.mesaLimpa.${id}`) ?? 0);
    this.mesa.set(undefined);
    this.pararMesa = this.mesas.observar(id, (m) => {
      this.mesa.set(m);
      // Só a mesa que a pessoa conduz entra na lista de mesas dela (a de jogador vem pelas fichas).
      if (m && (!m.dono || m.dono === this.conta.usuario()?.uid)) this.mesas.lembrar(m.id, m.nome);
    });
  }

  private sincronizarFichas(ids: string[]): void {
    for (const [id, o] of [...this.observadas]) {
      if (ids.includes(id)) continue;
      o.ficha();
      o.rolagens();
      this.observadas.delete(id);
      this.fichas.update(({ [id]: _, ...resto }) => resto);
      this.rolagens.update(({ [id]: _, ...resto }) => resto);
      if (this.filtro() === id) this.filtro.set('');
    }
    for (const id of ids) {
      if (this.observadas.has(id)) continue;
      this.fichas.update((f) => ({ ...f, [id]: this.fichasService.obter(id) }));
      this.observadas.set(id, {
        ficha: this.fichasService.observar(id, (r) =>
          this.fichas.update((f) => ({ ...f, [id]: r?.personagem ?? null })),
        ),
        rolagens: this.nuvem.observarRolagens(id, (lista) =>
          this.rolagens.update((r) => ({ ...r, [id]: lista })),
        ),
      });
    }
  }

  private fecharTudo(): void {
    this.pararMesa?.();
    this.pararMesa = undefined;
    for (const o of this.observadas.values()) {
      o.ficha();
      o.rolagens();
    }
    this.observadas.clear();
    this.fichas.set({});
    this.rolagens.set({});
  }

  protected renomear(nome: string): void {
    const m = this.mesa();
    if (m && this.souMestre() && nome.trim() !== m.nome) this.mesas.renomear(m.id, nome.trim());
  }

  protected remover(fichaId: string): void {
    const m = this.mesa();
    if (m) this.mesas.removerFicha(m.id, fichaId);
    this.confirmando.set(null);
  }

  protected async copiarConvite(mesaId: string): Promise<void> {
    const link = linkDoConvite(mesaId);
    try {
      await navigator.clipboard.writeText(link);
      this.conviteCopiado.set(true);
      setTimeout(() => this.conviteCopiado.set(false), 2000);
    } catch {
      this.conviteManual.set(true);
    }
  }

  protected verFicha(id: string): void {
    this.inimigosAbertos.set(true);
    this.focoNaJanela.set({ id, vez: Date.now() });
  }

  /** Puxar a borda esquerda das mensagens muda a largura delas (a mesa ocupa o resto). */
  protected puxarLargura(evento: PointerEvent): void {
    if (evento.button !== 0) return;
    evento.preventDefault();
    const x0 = evento.clientX;
    const inicio = this.larguraDasMensagens();
    const maxima = () => Math.max(LARGURA_MINIMA, Math.min(720, window.innerWidth * 0.5));
    travarSelecao(true);
    const mover = (e: PointerEvent) =>
      this.larguraDasMensagens.set(
        Math.round(Math.min(maxima(), Math.max(LARGURA_MINIMA, inicio - (e.clientX - x0)))),
      );
    const soltar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      travarSelecao(false);
      gravarLocal(CHAVE_LARGURA, this.larguraDasMensagens());
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar);
  }

  protected alternarCamerasNoCombate(): void {
    const ver = !this.camerasNoCombate();
    this.camerasNoCombate.set(ver);
    gravarLocal(CHAVE_CAMERAS_NO_COMBATE, ver);
  }

  protected mudarVista(vista: Vista): void {
    this.vista.set(vista);
    gravarLocal(CHAVE_VISTA, vista);
  }

  /** O mestre entra como "Mestre"; o jogador, pela ficha dele que está na mesa. */
  protected entrarNaChamada(mesaId: string, comCamera: boolean): void {
    if (this.souMestre()) {
      this.chamada.entrar(mesaId, 'Mestre', comCamera);
      return;
    }
    const ficha = this.minhaFicha();
    const nome = ficha?.nome || this.conta.usuario()?.nome || 'Jogador';
    this.chamada.entrar(mesaId, nome, comCamera, ficha?.id ?? '');
  }

  /** A câmera de quem entrou na chamada pela ficha (inclusive a própria, para o jogador). */
  protected cameraDa(fichaId: string): Participante | undefined {
    return this.chamada.participantes().find((c) => c.ficha === fichaId);
  }

  protected corDe(p: Personagem): string {
    return corDoPersonagem(p, (this.mesa()?.fichas ?? []).indexOf(p.id));
  }

  protected textoDaVida(p: Personagem): string {
    return textoDaVida(p) || '–';
  }

  /** "Maga 5, Ana, concentrando": a linha curta do palco. */
  protected linhaCurta(p: Personagem): string {
    const classe = [p.classe, p.nivel || ''].filter(Boolean).join(' ');
    return [classe, p.jogador, this.concentrandoEm(p) ? 'concentrando' : '']
      .filter(Boolean)
      .join(', ');
  }

  /** "Alto Elfo, Maga 5, jogado por Ana": a linha do cartão do Escudo. */
  protected linhaLonga(p: Personagem): string {
    const classe = [p.classe, p.nivel || ''].filter(Boolean).join(' ');
    return [p.raca, classe, p.jogador ? 'jogado por ' + p.jogador : ''].filter(Boolean).join(', ');
  }

  /** O nome da magia em concentração; '' = nenhuma. */
  protected concentrandoEm(p: Personagem): string {
    const id = p.magias.concentrando;
    return id ? (p.magias.conhecidas.find((m) => m.id === id)?.nome ?? '') : '';
  }

  protected alternarJanela(): void {
    const cameras = this.camerasJanela();
    if (!cameras) return;
    if (cameras.desencaixada()) cameras.encaixar();
    else cameras.desencaixar();
  }

  protected sairDaChamada(): void {
    this.camerasJanela()?.encaixar();
    this.chamada.sair();
  }

  protected resumo(p: Personagem): string {
    const partes = [p.raca, p.classe, p.nivel ? `nível ${p.nivel}` : ''].filter(Boolean);
    return partes.length ? partes.join(', ') : 'Ficha em branco';
  }
}
