import { Injectable, signal } from '@angular/core';
import type DiceBox from '@3d-dice/dice-box-threejs';
import { corDosNumeros } from '../regras/dados-3d';
import { gravarLocal, lerLocal } from './armazenamento';

const CHAVE_LIGADO = 'fichas.dados3d';
const CHAVE_SOM = 'fichas.dados3dSom';
/** Quanto tempo o total fica na tela depois que os dados param, antes de ir para o chat (ms). */
const TOTAL_NA_TELA_MS = 1300;
/** Os dados somem nisto (ms; igual à transição de `.dados-3d`). */
const SUMIR_MS = 250;
/** Se a animação travar (aba em segundo plano, WebGL perdido), a rolagem segue para o chat depois disto (ms). */
const LIMITE_MS = 9000;
/** Rolagens esperando a vez: com mais que isto na fila, as próximas vão direto para o chat. */
const MAX_NA_FILA = 3;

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
  readonly som = signal(lerLocal<boolean>(CHAVE_SOM) ?? true);

  private caixa: Promise<DiceBox | null> | null = null;
  private camada: HTMLElement | null = null;
  private placar: HTMLElement | null = null;
  private fila: Promise<void> = Promise.resolve();
  private naFila = 0;
  private audio: AudioContext | null = null;
  private ultimaBatida = 0;

  ligar(ligar: boolean): void {
    this.ligado.set(ligar);
    gravarLocal(CHAVE_LIGADO, ligar);
  }

  ligarSom(ligar: boolean): void {
    this.som.set(ligar);
    gravarLocal(CHAVE_SOM, ligar);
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
        material: 'plastic',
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
      // Sem os sons da biblioteca (arquivos de áudio): o som é gerado aqui, em `batida`.
      sounds: false,
      shadows: true,
      theme_surface: 'green-felt',
      theme_material: 'plastic',
      gravity_multiplier: 400,
      baseScale: 150,
      strength: 1.2,
    });
    await caixa.initialize();
    caixa.resizeWorld();
    caixa.eventCollide = ({ body }) => {
      if (caixa.animstate === 'simulate' || !this.som()) return;
      this.batida(body?.velocity?.length() ?? 0);
    };
    return caixa;
  }

  private prepararAudio(): void {
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === 'suspended') void this.audio.resume();
    } catch {
      this.audio = null;
    }
  }

  /**
   * O estalo de um dado batendo: um sopro curto de ruído filtrado (o plástico) mais um tique agudo, mais alto quanto
   * mais rápido o dado vinha. Batidas a menos de 35 ms uma da outra viram uma só.
   */
  private batida(velocidade: number): void {
    const ctx = this.audio;
    if (!ctx || velocidade < 250) return;
    const agora = ctx.currentTime;
    if (agora - this.ultimaBatida < 0.035) return;
    this.ultimaBatida = agora;
    const volume = Math.min(velocidade / 6000, 0.5);
    const duracao = 0.05;
    const ruido = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duracao), ctx.sampleRate);
    const dados = ruido.getChannelData(0);
    for (let i = 0; i < dados.length; i++)
      dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 3;
    const fonte = ctx.createBufferSource();
    fonte.buffer = ruido;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = 2200 + Math.random() * 1800;
    filtro.Q.value = 1.4;
    const ganho = ctx.createGain();
    ganho.gain.setValueAtTime(volume, agora);
    ganho.gain.exponentialRampToValueAtTime(0.001, agora + duracao);
    fonte.connect(filtro).connect(ganho).connect(ctx.destination);
    fonte.start(agora);
    const tique = ctx.createOscillator();
    tique.frequency.value = 3200 + Math.random() * 1500;
    const ganhoTique = ctx.createGain();
    ganhoTique.gain.setValueAtTime(volume * 0.25, agora);
    ganhoTique.gain.exponentialRampToValueAtTime(0.001, agora + 0.02);
    tique.connect(ganhoTique).connect(ctx.destination);
    tique.start(agora);
    tique.stop(agora + 0.03);
  }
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
