import { computed, inject, Injectable, signal } from '@angular/core';
import { SERVIDORES_ICE } from '../camera.config';
import { novoId } from '../modelos/personagem';
import { Cancelar, NuvemService, PresencaRemota, Sinal, TipoSinal } from './nuvem.service';

/** Renovação da presença; quem fica sem renovar por `SEM_SINAL_MS` é tirado da chamada. */
const PULSO_MS = 15_000;
const SEM_SINAL_MS = 50_000;
/** Presença com relógio tão antigo é lixo de uma aba que fechou sem avisar. */
const PRESENCA_VELHA_MS = 10 * 60_000;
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
}

interface Remoto {
  nome: string;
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
    };
    const outros = Object.entries(this.remotos())
      .map(([id, r]) => ({ id, ...r, local: false }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    return [eu, ...outros];
  });

  readonly temCamera = computed(() => !!this.local());

  private meuId = '';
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

  async entrar(mesaId: string, nome: string, comCamera: boolean): Promise<void> {
    if (this.mesa()) this.sair();
    this.erro.set('');
    this.entrando.set(true);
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
    this.meuId = novoId();
    this.meuNome.set(nome || 'Sem nome');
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
      );
  }

  // Quem está na sala ------------------------------------------------------------------

  private atualizarPresencas(lista: PresencaRemota[]): void {
    const agora = Date.now();
    const mesa = this.mesa();
    if (!mesa) return;
    const presentes = new Set<string>();
    for (const p of lista) {
      if (p.id === this.meuId) continue;
      if (agora - p.vivo > PRESENCA_VELHA_MS) {
        this.nuvem.removerPresenca(mesa, p.id);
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
