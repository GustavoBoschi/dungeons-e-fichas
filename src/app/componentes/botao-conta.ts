import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { nomeCurto } from '../regras/conta';
import { inicialDoNome } from '../regras/retrato';
import { ContaService } from '../servicos/conta.service';

/** Na barra: "Entrar" sem conta, ou a inicial e o primeiro nome de quem entrou (abre "Sua conta"). */
@Component({
  selector: 'app-botao-conta',
  imports: [RouterLink],
  template: `
    @if (conta.disponivel) {
      @if (conta.usuario(); as u) {
        <a class="botao-barra botao-conta" routerLink="/conta" [title]="'Sua conta: ' + u.email">
          <span class="conta-mini" aria-hidden="true">{{ inicial() }}</span>
          <span class="conta-nome">{{ nome() }}</span>
        </a>
      } @else if (!naTelaDeEntrar()) {
        <a
          class="botao-barra"
          routerLink="/entrar"
          [queryParams]="{ voltar: voltar() }"
          title="Entre para levar as fichas a qualquer computador"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
          Entrar
        </a>
      }
    }
  `,
})
export class BotaoConta {
  protected readonly conta = inject(ContaService);
  private readonly router = inject(Router);
  protected readonly nome = computed(() => {
    const u = this.conta.usuario();
    return u ? nomeCurto(u.nome, u.email) : '';
  });
  protected readonly inicial = computed(() => inicialDoNome(this.nome()));

  protected naTelaDeEntrar(): boolean {
    return this.router.url.startsWith('/entrar');
  }

  /** Depois de entrar, volta para a página em que a pessoa estava. */
  protected voltar(): string {
    return this.router.url;
  }
}
