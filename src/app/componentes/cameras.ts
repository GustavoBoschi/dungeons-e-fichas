import {
  Component,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { ChamadaService } from '../servicos/chamada.service';

/** `<video [appFluxo]="stream">`: o Angular não liga `srcObject` sozinho. */
@Directive({ selector: 'video[appFluxo]' })
export class FluxoVideo {
  readonly appFluxo = input<MediaStream | null>(null);

  constructor() {
    const video = inject<ElementRef<HTMLVideoElement>>(ElementRef).nativeElement;
    effect(() => {
      const stream = this.appFluxo();
      if (video.srcObject !== stream) video.srcObject = stream;
      if (stream) video.play().catch(() => {});
    });
  }
}

/**
 * Câmeras da mesa (só imagem, sem som). Na mesa do mestre fica no meio da página; na ficha, flutua no canto.
 * A chamada em si é do `ChamadaService` e continua ao trocar entre a mesa e as fichas.
 */
@Component({
  selector: 'app-cameras',
  imports: [FluxoVideo],
  host: { class: 'cameras', '[class.flutuante]': 'flutuante()' },
  template: `
    <header class="cameras-topo">
      <h2>Câmeras</h2>
      @if (chamada.mesa()) {
        @if (chamada.temCamera()) {
          <button type="button" class="botao-texto" (click)="chamada.alternarPausa()">
            {{ chamada.pausada() ? 'Mostrar imagem' : 'Pausar imagem' }}
          </button>
        }
        <button type="button" class="botao perigo" (click)="chamada.sair()">Sair</button>
      }
      @if (flutuante()) {
        <button
          type="button"
          class="botao-icone"
          (click)="fechar.emit()"
          aria-label="Esconder câmeras"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      }
    </header>

    @if (!chamada.mesa()) {
      <p class="cameras-texto">Só imagem, sem som: use o programa de voz de sempre junto.</p>
      <div class="cameras-acoes">
        <button
          type="button"
          class="botao principal"
          [disabled]="chamada.entrando()"
          (click)="entrar(true)"
        >
          {{ chamada.entrando() ? 'Abrindo a câmera…' : 'Ligar minha câmera' }}
        </button>
        <button type="button" class="botao" [disabled]="chamada.entrando()" (click)="entrar(false)">
          Só assistir
        </button>
      </div>
    } @else {
      <ul class="cameras-grade">
        @for (p of chamada.participantes(); track p.id) {
          <li class="camera" [class.sem-imagem]="!p.camera || !p.stream" [class.local]="p.local">
            <video [appFluxo]="p.stream" autoplay playsinline muted></video>
            <span class="camera-inicial" aria-hidden="true">{{ inicial(p.nome) }}</span>
            <span class="camera-nome">
              {{ p.local ? p.nome + ' (você)' : p.nome }}
              @if (!p.local && !p.conectado) {
                <small>conectando…</small>
              }
            </span>
          </li>
        }
      </ul>
      @if (chamada.participantes().length === 1) {
        <p class="cameras-texto">Ninguém mais entrou ainda.</p>
      }
    }
    @if (chamada.erro()) {
      <p class="lista-erro" role="alert">{{ chamada.erro() }}</p>
    }
  `,
})
export class Cameras {
  readonly mesa = input.required<string>();
  /** Nome que os outros veem embaixo da sua câmera. */
  readonly nome = input.required<string>();
  readonly flutuante = input(false);
  readonly fechar = output<void>();

  protected readonly chamada = inject(ChamadaService);

  constructor() {
    inject(DestroyRef).onDestroy(this.chamada.registrarTela());
  }

  protected entrar(comCamera: boolean): void {
    this.chamada.entrar(this.mesa(), this.nome(), comCamera);
  }

  protected inicial(nome: string): string {
    return (nome.trim()[0] ?? '?').toUpperCase();
  }
}
