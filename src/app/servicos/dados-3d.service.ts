import { computed, Injectable, signal } from '@angular/core';
import type DiceBox from '@3d-dice/dice-box-threejs';
import { corDosNumeros, ganhoDoVolume, VOLUME_PADRAO, volumeInicial } from '../regras/dados-3d';
import { gravarLocal, lerLocal } from './armazenamento';

const CHAVE_LIGADO = 'fichas.dados3d';
/** O interruptor antigo do som (só lido, para quem o tinha desligado continuar sem som). */
const CHAVE_SOM = 'fichas.dados3dSom';
const CHAVE_VOLUME = 'fichas.dados3dVolume';
/** Quanto tempo o total fica na tela depois que os dados param, antes de ir para o chat (ms). */
const TOTAL_NA_TELA_MS = 1300;
/** Os dados somem nisto (ms; igual à transição de `.dados-3d`). */
const SUMIR_MS = 250;
/** Se a animação travar (aba em segundo plano, WebGL perdido), a rolagem segue para o chat depois disto (ms). */
const LIMITE_MS = 9000;
/** Rolagens esperando a vez: com mais que isto na fila, as próximas vão direto para o chat. */
const MAX_NA_FILA = 3;
/** Acabamento brilhante de resina (o "glass" da biblioteca: pouca aspereza, sem metal). */
const MATERIAL = 'glass';
/**
 * A física dos dados. `gravidade` multiplica 9,8 (unidades da biblioteca); `tamanho` é o `baseScale` (px); `forca`, a
 * do arremesso; os quiques são a restituição (0 a 1); `paradoPor` é quanto tempo (s) o dado fica parado até contar.
 */
const FISICA = {
  gravidade: 900,
  tamanho: 125,
  forca: 1.3,
  quiqueNaMesa: 0.3,
  quiqueNaParede: 0.45,
  atrito: 0.75,
  freioAoAndar: 0.2,
  freioAoGirar: 0.3,
  paradoPor: 0.3,
};
/** Abaixo disto (unidades por segundo da biblioteca) a batida não faz som: é o dado assentando. */
const VELOCIDADE_DO_SOM = 200;
/**
 * Quantas gravações há de cada tipo em `public/sons-dados` (`dado-1.mp3`..., `mesa-1.mp3`...). Só entram batidas
 * únicas: as gravações com duas batidas no mesmo arquivo soavam como eco.
 */
const SONS = { dado: 10, mesa: 7 };
/**
 * A batida na mesa é cortada aqui (s): o "toc" acaba em uns 50 ms e o resto da gravação é a ressonância da sala onde
 * ela foi feita (até 270 ms), que soava como eco. Mantém o som inteiro até `CORTE_MESA[0]` e some até `CORTE_MESA[1]`.
 */
const CORTE_MESA = [0.05, 0.11] as const;

export interface Lance3d {
  notacao: string;
  /** Nome da cor no chat (`azul`, `ouro`...); vazio usa a cor de destaque do tema. */
  cor: string;
  total: number;
  rotulo: string;
}

/**
 * Os dados 3D: antes de uma rolagem ir para o chat, os dados caem no meio da tela (com física) já no número sorteado
 * pelo site, o total aparece e só então a rolagem entra no chat. Só quem rolou vê. A biblioteca (three.js e
 * cannon-es) é carregada na primeira rolagem; sem WebGL, a rolagem vai direto para o chat.
 */
@Injectable({ providedIn: 'root' })
export class Dados3dService {
  /** Preferência deste navegador; começa desligada para quem pede menos movimento no sistema. */
  readonly ligado = signal(lerLocal<boolean>(CHAVE_LIGADO) ?? !menosMovimento());
  /** Volume do som dos dados, de 0 (sem som) a 100; preferência deste navegador. */
  readonly volume = signal(
    volumeInicial(lerLocal<number>(CHAVE_VOLUME), lerLocal<boolean>(CHAVE_SOM)),
  );
  readonly som = computed(() => this.volume() > 0);
  /** O volume de antes do mudo, para o botão de mudo voltar a ele. */
  private volumeAntesDoMudo = VOLUME_PADRAO;

  private caixa: Promise<DiceBox | null> | null = null;
  private camada: HTMLElement | null = null;
  private placar: HTMLElement | null = null;
  private fila: Promise<void> = Promise.resolve();
  private naFila = 0;
  private audio: AudioContext | null = null;
  private saida: GainNode | null = null;
  private ultimaBatida = 0;
  private readonly sons: { dado: AudioBuffer[]; mesa: AudioBuffer[] } = { dado: [], mesa: [] };
  private carregandoSons: Promise<void> | null = null;

  ligar(ligar: boolean): void {
    this.ligado.set(ligar);
    gravarLocal(CHAVE_LIGADO, ligar);
  }

  mudarVolume(volume: number): void {
    const v = volumeInicial(volume, null);
    this.volume.set(v);
    gravarLocal(CHAVE_VOLUME, v);
    if (this.saida) this.saida.gain.value = ganhoDoVolume(v);
  }

  /** Sem som, ou de volta ao volume de antes. */
  alternarMudo(): void {
    if (this.som()) {
      this.volumeAntesDoMudo = this.volume();
      this.mudarVolume(0);
    } else {
      this.mudarVolume(this.volumeAntesDoMudo || VOLUME_PADRAO);
    }
  }

  /** Uma batida de amostra no volume escolhido (ao soltar a barra), para a pessoa ouvir como ficou. */
  async testarVolume(): Promise<void> {
    if (!this.som()) return;
    this.prepararAudio();
    await this.carregandoSons;
    this.ultimaBatida = 0;
    this.batida(2500, false);
  }

  /** Rola na tela e resolve quando a rolagem pode ir para o chat (nunca rejeita). */
  mostrar(lance: Lance3d): Promise<void> {
    // Fila cheia: esta não rola na tela, mas espera a vez para o chat manter a ordem das rolagens.
    const rolar = this.naFila < MAX_NA_FILA;
    this.naFila++;
    // O som precisa nascer do clique da pessoa (regra dos navegadores), antes de esperar a fila.
    if (rolar && this.som()) this.prepararAudio();
    const vez = this.fila.then(() =>
      rolar
        ? Promise.race([this.animar(lance), esperar(LIMITE_MS)]).catch(() => undefined)
        : undefined,
    );
    this.fila = vez.finally(() => {
      this.naFila--;
      this.esconder();
    });
    return this.fila;
  }

  private async animar(lance: Lance3d): Promise<void> {
    const caixa = await this.carregar();
    if (!caixa || !this.camada || !this.placar) return;
    const fundo = corDaPaleta(lance.cor);
    await caixa.updateConfig({
      theme_customColorset: {
        name: 'jogador-' + fundo.hex,
        foreground: corDosNumeros(fundo.r, fundo.g, fundo.b),
        background: fundo.hex,
        outline: fundo.hex,
        texture: 'none',
        material: MATERIAL,
      },
    });
    this.placar.classList.remove('aparece');
    this.placar.style.setProperty('--cor-dado', fundo.hex);
    this.placar.querySelector('b')!.textContent = String(lance.total);
    this.placar.querySelector('span')!.textContent = lance.rotulo;
    this.camada.classList.add('rolando');
    await caixa.roll(lance.notacao);
    this.placar.classList.add('aparece');
    await esperar(TOTAL_NA_TELA_MS);
  }

  private esconder(): void {
    if (this.naFila > 0 || !this.camada) return;
    this.camada.classList.remove('rolando');
    this.placar?.classList.remove('aparece');
    // Limpar para o laço de desenho da biblioteca parar (ela redesenha enquanto há dados na mesa).
    setTimeout(() => {
      if (this.naFila === 0) void this.caixa?.then((c) => c?.clearDice());
    }, SUMIR_MS);
  }

  private carregar(): Promise<DiceBox | null> {
    this.caixa ??= this.criar().catch((erro) => {
      console.warn('Dados 3D indisponíveis; as rolagens vão direto para o chat.', erro);
      return null;
    });
    return this.caixa;
  }

  private async criar(): Promise<DiceBox | null> {
    if (!temWebGl()) return null;
    const { default: Caixa } = await import('@3d-dice/dice-box-threejs');
    const camada = document.createElement('div');
    camada.id = 'dados-3d';
    camada.className = 'dados-3d';
    camada.setAttribute('aria-hidden', 'true');
    const placar = document.createElement('div');
    placar.className = 'dados-3d-total';
    placar.append(document.createElement('b'), document.createElement('span'));
    document.body.append(camada, placar);
    this.camada = camada;
    this.placar = placar;
    const caixa = new Caixa('#dados-3d', {
      // O som da biblioteca fica desligado: ela trava a abertura até baixar todas as gravações e não toca duas iguais
      // juntas. As mesmas gravações tocam aqui, em `batida`.
      sounds: false,
      shadows: true,
      theme_surface: 'green-felt',
      theme_material: MATERIAL,
      gravity_multiplier: FISICA.gravidade,
      baseScale: FISICA.tamanho,
      strength: FISICA.forca,
    });
    await caixa.initialize();
    caixa.resizeWorld();
    pesarOsDados(caixa);
    caixa.eventCollide = ({ body, target }) => {
      if (caixa.animstate === 'simulate' || !this.som()) return;
      // Na batida contra a mesa, o outro corpo é a mesa (parada): a velocidade que conta é a do dado.
      const velocidade = Math.max(body?.velocity?.length() ?? 0, target?.velocity?.length() ?? 0);
      this.batida(velocidade, (body?.mass ?? 0) > 0 && (target?.mass ?? 0) > 0);
    };
    return caixa;
  }

  /** Abre o áudio (precisa nascer de um clique) e começa a baixar as gravações, uma vez só. */
  private prepararAudio(): void {
    try {
      if (!this.audio) {
        this.audio = new AudioContext();
        // Um limitador na saída: só segura os picos de várias batidas juntas, sem levantar o fim baixo das gravações.
        const compressor = this.audio.createDynamicsCompressor();
        compressor.threshold.value = -6;
        compressor.knee.value = 0;
        compressor.ratio.value = 20;
        compressor.attack.value = 0.001;
        compressor.release.value = 0.05;
        this.saida = this.audio.createGain();
        this.saida.gain.value = ganhoDoVolume(this.volume());
        this.saida.connect(compressor).connect(this.audio.destination);
        this.carregandoSons = this.carregarSons(this.audio);
      }
      if (this.audio.state === 'suspended') void this.audio.resume();
    } catch {
      this.audio = null;
    }
  }

  /**
   * As gravações de dado de verdade (as da biblioteca dos dados 3D, copiadas para `public/sons-dados`): batidas de
   * dado de resina contra dado e de dado numa mesa de madeira. Cada uma entra na lista assim que chega, então as
   * primeiras batidas já tocam enquanto o resto baixa.
   */
  private async carregarSons(ctx: AudioContext): Promise<void> {
    const baixar = async (nome: string, lista: AudioBuffer[]) => {
      try {
        const resposta = await fetch(new URL('sons-dados/' + nome, document.baseURI));
        lista.push(await ctx.decodeAudioData(await resposta.arrayBuffer()));
      } catch {
        // Uma gravação que falhou só fica de fora; as outras tocam.
      }
    };
    await Promise.all([
      ...Array.from({ length: SONS.dado }, (_, i) => baixar(`dado-${i + 1}.mp3`, this.sons.dado)),
      ...Array.from({ length: SONS.mesa }, (_, i) => baixar(`mesa-${i + 1}.mp3`, this.sons.mesa)),
    ]);
  }

  /**
   * Uma batida: uma das gravações sorteada (dado contra dado ou dado na mesa), mais alta quanto mais rápido o dado
   * vinha e com a velocidade de reprodução um pouco variada para duas batidas não soarem iguais; na mesa, sem a
   * ressonância do fim (`CORTE_MESA`). Batidas a menos de 20 ms uma da outra viram uma só.
   */
  private batida(velocidade: number, dadoComDado: boolean): void {
    const ctx = this.audio;
    const saida = this.saida;
    const lista = dadoComDado ? this.sons.dado : this.sons.mesa;
    if (!ctx || !saida || !lista.length || velocidade < VELOCIDADE_DO_SOM) return;
    const agora = ctx.currentTime;
    if (agora - this.ultimaBatida < 0.02) return;
    this.ultimaBatida = agora;
    const fonte = ctx.createBufferSource();
    fonte.buffer = lista[Math.floor(Math.random() * lista.length)];
    fonte.playbackRate.value = 0.92 + Math.random() * 0.16;
    const ganho = ctx.createGain();
    const volume = Math.min(Math.max(velocidade / 2500, 0.12), 1);
    ganho.gain.setValueAtTime(volume, agora);
    fonte.connect(ganho).connect(saida);
    // `stop` só vale depois de `start` (antes, o navegador recusa com erro).
    fonte.start(agora);
    if (!dadoComDado) {
      ganho.gain.setValueAtTime(volume, agora + CORTE_MESA[0]);
      ganho.gain.linearRampToValueAtTime(0, agora + CORTE_MESA[1]);
      fonte.stop(agora + CORTE_MESA[1]);
    }
  }
}

/**
 * Deixa os dados pesados como os de resina: quicam pouco nas paredes e na mesa, giram menos tempo e param logo
 * (a biblioteca vem com paredes que devolvem toda a força e espera quase um segundo parado antes de dar o resultado).
 * Vale também para a simulação que decide como os dados caem, porque os dois passam por `addBody`.
 */
function pesarOsDados(caixa: DiceBox): void {
  for (const contato of caixa.world.contactmaterials) {
    contato.restitution = contato.restitution >= 1 ? FISICA.quiqueNaParede : FISICA.quiqueNaMesa;
    contato.friction = FISICA.atrito;
  }
  const adicionar = caixa.world.addBody.bind(caixa.world);
  caixa.world.addBody = (corpo) => {
    if (corpo.mass > 0) {
      corpo.linearDamping = FISICA.freioAoAndar;
      corpo.angularDamping = FISICA.freioAoGirar;
      corpo.sleepTimeLimit = FISICA.paradoPor;
    }
    adicionar(corpo);
  };
}

function esperar(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function menosMovimento(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function temWebGl(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * A cor de um nome da paleta (`azul`) como o tema a pinta agora: o CSS resolve a variável num elemento de teste e um
 * canvas de um pixel a converte para RGB (as variáveis podem estar em qualquer formato de cor do CSS).
 */
function corDaPaleta(nome: string): { hex: string; r: number; g: number; b: number } {
  const teste = document.createElement('span');
  teste.className = 'cor';
  if (nome) teste.dataset['cor'] = nome;
  teste.style.display = 'none';
  document.body.append(teste);
  const css =
    getComputedStyle(teste).getPropertyValue('--cor-autor').trim() ||
    getComputedStyle(document.documentElement).getPropertyValue('--destaque').trim() ||
    '#c0392b';
  teste.remove();
  const tela = document.createElement('canvas');
  tela.width = tela.height = 1;
  const ctx = tela.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  const hex = '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
  return { hex, r, g, b };
}
