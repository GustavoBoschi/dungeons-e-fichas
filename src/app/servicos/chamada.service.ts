import { computed, inject, Injectable, signal } from '@angular/core';
import { SERVIDORES_ICE } from '../camera.config';
import { novoId } from '../modelos/personagem';
import { Cancelar, NuvemService, PresencaRemota, Sinal, TipoSinal } from './nuvem.service';

/** Renovação da presença; quem fica sem renovar por `SEM_SINAL_MS` é tirado da chamada. */
const PULSO_MS = 15_000;
const SEM_SINAL_MS = 50_000;
/** Presença com relógio tão antigo é lixo de uma aba que fechou sem avisar. */
const PRESENCA_VELHA_MS = 10 * 60_000;
/**
 * Identifica esta aba nas presenças (ver `PresencaRemota.aparelho`). Fica no armazenamento da aba: sobrevive a
 * recarregar a página (o caso que deixa presenças velhas), e duas abas do mesmo navegador continuam sendo duas
 * pessoas na chamada.
 */
const CHAVE_APARELHO = 'fichas.aparelho';

function idDoAparelho(): string {
  try {
    const salvo = sessionStorage.getItem(CHAVE_APARELHO);
    if (salvo) return salvo;
    const novo = novoId();
    sessionStorage.setItem(CHAVE_APARELHO, novo);
    return novo;
  } catch {
    return novoId();
  }
}

/** Tempo para outra tela com câmeras abrir (troca de página) antes de sair da chamada. */
const ESPERA_PARA_SAIR_MS = 2_000;

export interface Participante {
  id: string;
  nome: string;
  /** Está mandando imagem (false = câmera desligada, pausada ou só assistindo). */
  camera: boolean;
  local: boolean;
  stream: MediaStream | null;
  conectado: boolean;
  /** Ficha de quem entrou por ela; '' = o mestre ou sem ficha. */
  ficha: string;
  /** A conta (a mesa acha o mestre por ela); '' = desconhecida. */
  uid: string;
}

interface Remoto {
  nome: string;
  ficha: string;
  uid: string;
  camera: boolean;
  stream: MediaStream | null;
  conectado: boolean;
}

interface Par {
  pc: RTCPeerConnection;
  /** Caminhos de rede que chegaram antes da descrição da outra ponta. */
  pendentes: RTCIceCandidateInit[];
  euChamo: boolean;
}

/**
 * Chamada de câmeras de uma mesa: só imagem, sem som. Cada par de pessoas tem uma conexão WebRTC direta
 * (malha): cada câmera é enviada uma vez para cada participante, o que vai bem até umas 6 pessoas.
 *
 * O Firestore só faz o encontro: a lista de quem está na sala (`camera/`) e as mensagens de conexão
 * (`sinais/`). Em cada par, quem tem o id menor faz a oferta; o outro responde.
 *
 * Fica na raiz do app para a chamada não cair ao trocar entre a mesa e uma ficha. Sai sozinha quando nenhuma
 * tela com câmeras fica aberta.
 */
@Injectable({ providedIn: 'root' })
export class ChamadaService {
  private readonly nuvem = inject(NuvemService);

  /** Mesa da chamada atual; null = fora de chamada. */
  readonly mesa = signal<string | null>(null);
  readonly entrando = signal(false);
  readonly erro = signal('');
  readonly pausada = signal(false);
  private readonly local = signal<MediaStream | null>(null);
  private readonly remotos = signal<Record<string, Remoto>>({});
  private readonly meuNome = signal('');
  private readonly minhaFicha = signal('');

  readonly participantes = computed<Participante[]>(() => {
    if (!this.mesa()) return [];
    const local = this.local();
    const eu: Participante = {
      id: this.meuId,
      nome: this.meuNome(),
      camera: !!local && !this.pausada(),
      local: true,
      stream: local,
      conectado: true,
      ficha: this.minhaFicha(),
      uid: this.meuUid,
    };
    const outros = Object.entries(this.remotos())
      .map(([id, r]) => ({ id, ...r, local: false }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    return [eu, ...outros];
  });

  readonly temCamera = computed(() => !!this.local());

  private meuId = '';
  private meuUid = '';
  private readonly aparelho = idDoAparelho();
  private readonly pares = new Map<string, Par>();
  /** Caminhos de rede de quem ainda não mandou a oferta. */
  private readonly iceAntecipados = new Map<string, RTCIceCandidateInit[]>();
  /** Última presença vista de cada um e quando ela chegou (pelo relógio daqui, imune a relógio errado). */
  private readonly vistos = new Map<string, { vivo: number; em: number }>();
  private cancelamentos: Cancelar[] = [];
  private pulso: ReturnType<typeof setInterval> | undefined;
  private telas = 0;
  private saida: ReturnType<typeof setTimeout> | undefined;
  private readonly aoFecharAba = () => this.sair();

  /** Cada tela com câmeras se registra; a chamada sai quando a última fecha. Devolve o "cancelar registro". */
  registrarTela(): () => void {
    this.telas++;
    clearTimeout(this.saida);
    return () => {
      this.telas--;
      if (this.telas > 0) return;
      this.saida = setTimeout(() => {
        if (this.telas === 0) this.sair();
      }, ESPERA_PARA_SAIR_MS);
    };
  }

  /** `ficha`: a ficha por onde a pessoa entrou (a mesa do mestre põe a câmera no lugar dela). */
  async entrar(mesaId: string, nome: string, comCamera: boolean, ficha = ''): Promise<void> {
    this.meuUid = (await this.nuvem.contaAtual()) ?? '';
    this.erro.set('');
    this.entrando.set(true);
    // A câmera é aberta antes de sair de uma chamada: se o navegador negar, a pessoa continua onde estava.
    let stream: MediaStream | null = null;
    if (comCamera) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });
      } catch (e) {
        this.erro.set(mensagemDeErroDaCamera(e));
        this.entrando.set(false);
        return;
      }
    }
    if (this.mesa()) this.sair();
    this.meuId = novoId();
    this.meuNome.set(nome || 'Sem nome');
    this.minhaFicha.set(ficha);
    this.local.set(stream);
    this.pausada.set(false);
    this.remotos.set({});
    this.mesa.set(mesaId);

    this.cancelamentos.push(
      this.nuvem.observarSinais(mesaId, this.meuId, (s) => this.receberSinal(s)),
      this.nuvem.observarPresencas(mesaId, (lista) => this.atualizarPresencas(lista)),
    );
    this.anunciar();
    this.pulso = setInterval(() => {
      this.anunciar();
      this.tirarSumidos();
    }, PULSO_MS);
    window.addEventListener('pagehide', this.aoFecharAba);
    this.entrando.set(false);
  }

  sair(): void {
    const mesa = this.mesa();
    if (!mesa) return;
    window.removeEventListener('pagehide', this.aoFecharAba);
    clearInterval(this.pulso);
    this.cancelamentos.forEach((c) => c());
    this.cancelamentos = [];
    for (const id of [...this.pares.keys()]) this.fecharPar(id);
    this.iceAntecipados.clear();
    this.vistos.clear();
    this.local()
      ?.getTracks()
      .forEach((t) => t.stop());
    this.local.set(null);
    this.remotos.set({});
    this.mesa.set(null);
    this.nuvem.removerPresenca(mesa, this.meuId);
  }

  /**
   * Liga a câmera no meio da chamada. Quem entrou só assistindo tem as conexões montadas só para receber, então
   * volta para a chamada já com a câmera (os outros o veem sair e entrar em poucos segundos); quem só pausou, volta
   * a mostrar a imagem.
   */
  async ligarCamera(): Promise<void> {
    const mesa = this.mesa();
    if (!mesa) return;
    if (this.local()) {
      if (this.pausada()) this.alternarPausa();
      return;
    }
    await this.entrar(mesa, this.meuNome(), true, this.minhaFicha());
  }

  /** Pausa a imagem sem desconectar (os outros veem o nome no lugar do vídeo). */
  alternarPausa(): void {
    const track = this.local()?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    this.pausada.set(!track.enabled);
    this.anunciar();
  }

  private anunciar(): void {
    const mesa = this.mesa();
    if (mesa)
      this.nuvem.marcarPresenca(
        mesa,
        this.meuId,
        this.meuNome(),
        !!this.local() && !this.pausada(),
        this.minhaFicha(),
        this.aparelho,
      );
  }

  // Quem está na sala ------------------------------------------------------------------

  private atualizarPresencas(lista: PresencaRemota[]): void {
    const agora = Date.now();
    const mesa = this.mesa();
    if (!mesa) return;
    const presentes = new Set<string>();
    // De cada aparelho vale só a presença mais nova: a mesma pessoa que entrou de novo (ligou a câmera depois,
    // recarregou a página) deixa a antiga para trás até ela ser apagada. As velhas deste aparelho, apaga aqui.
    const chave = (p: PresencaRemota) => `${p.uid}|${p.aparelho}`;
    const daMinhaAba = (p: PresencaRemota) => p.aparelho === this.aparelho && p.uid === this.meuUid;
    const maisNova = new Map<string, PresencaRemota>();
    for (const p of lista) {
      if (!p.aparelho || p.id === this.meuId) continue;
      if (daMinhaAba(p)) {
        this.nuvem.removerPresenca(mesa, p.id);
        continue;
      }
      const atual = maisNova.get(chave(p));
      if (!atual || p.vivo > atual.vivo) maisNova.set(chave(p), p);
    }
    for (const p of lista) {
      if (p.id === this.meuId) continue;
      if (daMinhaAba(p)) continue;
      if (p.aparelho && maisNova.get(chave(p))?.id !== p.id) continue;
      if (agora - p.vivo > PRESENCA_VELHA_MS) {
        this.nuvem.apagarPresencaVelha(mesa, p.id);
        continue;
      }
      const visto = this.vistos.get(p.id);
      if (!visto || visto.vivo !== p.vivo) this.vistos.set(p.id, { vivo: p.vivo, em: agora });
      presentes.add(p.id);
      this.remotos.update((r) => ({
        ...r,
        [p.id]: {
          stream: r[p.id]?.stream ?? null,
          conectado: r[p.id]?.conectado ?? false,
          nome: p.nome || 'Sem nome',
          camera: p.camera,
          ficha: p.ficha,
          uid: p.uid,
        },
      }));
      if (!this.pares.has(p.id) && this.meuId < p.id) this.chamar(p.id);
    }
    for (const id of Object.keys(this.remotos())) if (!presentes.has(id)) this.esquecer(id);
  }

  private tirarSumidos(): void {
    const agora = Date.now();
    for (const [id, v] of this.vistos) if (agora - v.em > SEM_SINAL_MS) this.esquecer(id);
  }

  private esquecer(id: string): void {
    this.fecharPar(id);
    this.vistos.delete(id);
    this.iceAntecipados.delete(id);
    this.remotos.update(({ [id]: _, ...resto }) => resto);
  }

  // Conexões ---------------------------------------------------------------------------

  private criarPar(id: string, euChamo: boolean): Par {
    this.fecharPar(id);
    const pc = new RTCPeerConnection({ iceServers: SERVIDORES_ICE });
    const par: Par = { pc, pendentes: this.iceAntecipados.get(id) ?? [], euChamo };
    this.iceAntecipados.delete(id);
    this.pares.set(id, par);

    pc.onicecandidate = (e) => {
      if (e.candidate) this.enviar(id, 'ice', e.candidate.toJSON());
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      this.mudarRemoto(id, { stream });
    };
    pc.onconnectionstatechange = () => {
      if (this.pares.get(id) !== par) return;
      this.mudarRemoto(id, { conectado: pc.connectionState === 'connected' });
      // Caiu de vez: quem chama tenta de novo (se a pessoa ainda estiver na sala).
      if (pc.connectionState === 'failed' && euChamo) {
        setTimeout(() => {
          if (this.pares.get(id) === par && this.remotos()[id]) this.chamar(id);
        }, 2_000);
      }
    };
    return par;
  }

  private async chamar(id: string): Promise<void> {
    const par = this.criarPar(id, true);
    const local = this.local();
    const track = local?.getVideoTracks()[0];
    if (track && local) par.pc.addTransceiver(track, { direction: 'sendrecv', streams: [local] });
    else par.pc.addTransceiver('video', { direction: 'recvonly' });
    try {
      await par.pc.setLocalDescription(await par.pc.createOffer());
      this.enviar(id, 'oferta', par.pc.localDescription!.toJSON());
    } catch (e) {
      console.error('Câmeras: falha ao chamar', e);
    }
  }

  private async receberSinal(s: Sinal): Promise<void> {
    if (!this.mesa()) return;
    try {
      if (s.tipo === 'oferta') {
        const par = this.criarPar(s.de, false);
        await par.pc.setRemoteDescription(s.dados as RTCSessionDescriptionInit);
        const local = this.local();
        const track = local?.getVideoTracks()[0];
        const transceptor = par.pc.getTransceivers()[0];
        if (transceptor) {
          if (track) {
            await transceptor.sender.replaceTrack(track);
            if (local) transceptor.sender.setStreams(local);
            transceptor.direction = 'sendrecv';
          } else {
            transceptor.direction = 'recvonly';
          }
        }
        await par.pc.setLocalDescription(await par.pc.createAnswer());
        this.enviar(s.de, 'resposta', par.pc.localDescription!.toJSON());
        await this.aplicarPendentes(par);
      } else if (s.tipo === 'resposta') {
        const par = this.pares.get(s.de);
        if (!par || par.pc.signalingState !== 'have-local-offer') return;
        await par.pc.setRemoteDescription(s.dados as RTCSessionDescriptionInit);
        await this.aplicarPendentes(par);
      } else if (s.tipo === 'ice') {
        const candidato = s.dados as RTCIceCandidateInit;
        const par = this.pares.get(s.de);
        if (!par) {
          this.iceAntecipados.set(s.de, [...(this.iceAntecipados.get(s.de) ?? []), candidato]);
        } else if (par.pc.remoteDescription) {
          await par.pc.addIceCandidate(candidato);
        } else {
          par.pendentes.push(candidato);
        }
      }
    } catch (e) {
      console.error('Câmeras: sinal não aplicado', s.tipo, e);
    }
  }

  private async aplicarPendentes(par: Par): Promise<void> {
    const pendentes = par.pendentes.splice(0);
    for (const c of pendentes) await par.pc.addIceCandidate(c).catch(() => {});
  }

  private enviar(para: string, tipo: TipoSinal, dados: unknown): void {
    const mesa = this.mesa();
    if (mesa) this.nuvem.enviarSinal(mesa, { de: this.meuId, para, tipo, dados });
  }

  private mudarRemoto(id: string, mudanca: Partial<Remoto>): void {
    this.remotos.update((r) => (r[id] ? { ...r, [id]: { ...r[id], ...mudanca } } : r));
  }

  private fecharPar(id: string): void {
    const par = this.pares.get(id);
    if (!par) return;
    this.pares.delete(id);
    par.pc.onicecandidate = par.pc.ontrack = par.pc.onconnectionstatechange = null;
    par.pc.close();
    this.mudarRemoto(id, { stream: null, conectado: false });
  }
}

function mensagemDeErroDaCamera(e: unknown): string {
  const nome = (e as DOMException)?.name;
  if (nome === 'NotAllowedError')
    return 'O navegador não liberou a câmera. Clique no cadeado da barra de endereço e permita.';
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError')
    return 'Nenhuma câmera encontrada neste aparelho.';
  if (nome === 'NotReadableError')
    return 'A câmera está ocupada por outro programa (Discord, Meet...). Feche-o e tente de novo.';
  if (!window.isSecureContext) return 'A câmera só funciona em endereço https (ou no localhost).';
  return 'Não foi possível abrir a câmera.';
}
