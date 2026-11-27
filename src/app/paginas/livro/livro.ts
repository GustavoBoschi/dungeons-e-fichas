import { Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BarraApp } from '../../componentes/barra-app';
import { LivroAberto, LivroService } from '../../servicos/livro.service';

/**
 * O livro de regras em PDF, no leitor do próprio navegador (busca com Ctrl+F, zoom, índice e páginas).
 * A ficha abre esta página numa aba nova, para consultar regras sem sair da ficha.
 */
@Component({
  selector: 'app-livro',
  imports: [BarraApp],
  template: `
    <app-barra>
      @if (livro()) {
        <label class="botao-barra" title="Usar outro PDF neste navegador">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
          </svg>
          Trocar PDF
          <input type="file" accept="application/pdf,.pdf" hidden (change)="escolher($event)" />
        </label>
        @if (livro()!.origem === 'navegador') {
          <button
            type="button"
            class="botao-barra"
            (click)="esquecer()"
            title="Tira o PDF guardado neste navegador"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
            </svg>
            Esquecer PDF
          </button>
        }
      }
    </app-barra>

    @if (carregando()) {
      <div class="livro-vazio"><p class="lista-sub">Abrindo o livro…</p></div>
    } @else if (endereco(); as url) {
      <iframe class="livro-pdf" [src]="url" [title]="livro()!.nome"></iframe>
    } @else {
      <div class="livro-vazio">
        <svg class="livro-icone" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3.5 5.5c0-.8.7-1.5 1.5-1.5h5.5c.8 0 1.5.7 1.5 1.5V20c0-.8-.7-1.5-1.5-1.5H3.5z"
          />
          <path
            d="M20.5 5.5c0-.8-.7-1.5-1.5-1.5h-5.5c-.8 0-1.5.7-1.5 1.5V20c0-.8.7-1.5 1.5-1.5h7z"
          />
        </svg>
        <h1>Livro de regras</h1>
        <p class="lista-sub">
          Escolha o PDF do livro que você tem. Ele fica guardado só neste navegador: da próxima vez
          abre direto, e não vai para a internet.
        </p>
        <label class="botao principal">
          Escolher o PDF
          <input type="file" accept="application/pdf,.pdf" hidden (change)="escolher($event)" />
        </label>
        @if (erro()) {
          <p class="lista-erro" role="alert">{{ erro() }}</p>
        }
      </div>
    }
  `,
})
export class LivroPagina {
  private readonly livros = inject(LivroService);
  private readonly sanitizador = inject(DomSanitizer);

  protected readonly carregando = signal(true);
  protected readonly livro = signal<LivroAberto | null>(null);
  protected readonly endereco = signal<SafeResourceUrl | null>(null);
  protected readonly erro = signal('');

  constructor() {
    this.carregar();
  }

  private async carregar(): Promise<void> {
    this.carregando.set(true);
    const livro = await this.livros.abrir();
    this.livro.set(livro);
    // O endereço é sempre nosso (blob criado aqui ou arquivo do próprio site), nunca digitado por alguém.
    this.endereco.set(livro ? this.sanitizador.bypassSecurityTrustResourceUrl(livro.url) : null);
    this.carregando.set(false);
  }

  protected async escolher(evento: Event): Promise<void> {
    const campo = evento.target as HTMLInputElement;
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    try {
      await this.livros.guardar(arquivo);
      this.erro.set('');
      await this.carregar();
    } catch (e) {
      this.erro.set((e as Error).message || 'Não foi possível guardar o PDF.');
    }
  }

  protected async esquecer(): Promise<void> {
    await this.livros.esquecer();
    await this.carregar();
  }
}
