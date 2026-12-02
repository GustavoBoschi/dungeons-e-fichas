import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { idDaMesaNoTexto } from '../../regras/links';
import { MesasService } from '../../servicos/mesas.service';
import { NuvemService } from '../../servicos/nuvem.service';

/** Visão do mestre: as mesas que este navegador conhece, criar uma nova ou abrir uma pelo link. */
@Component({
  selector: 'app-mesas',
  imports: [RouterLink, Casca],
  template: `
    <app-casca>
      <div class="lista-pagina">
        <header class="lista-topo">
          <h1>Mesas</h1>
          <p class="lista-sub">
            Cada mesa junta as fichas dos jogadores: você abre e ajusta qualquer uma ao vivo e
            acompanha as rolagens de todos.
          </p>
        </header>

        @if (!nuvem.ativa) {
          <div class="aviso-nuvem" role="note">
            <strong>A visão do mestre precisa do banco online.</strong>
            Sem ele, cada ficha só existe no navegador de quem a criou. Configure o Firebase em
            <code>src/app/firebase.config.ts</code> (passo a passo no README, em "Mesa online").
          </div>
        } @else {
          <form class="lista-acoes" (submit)="$event.preventDefault(); criar(nome)">
            <input
              #nome
              class="campo-linha"
              placeholder="Nome da mesa"
              aria-label="Nome da nova mesa"
              maxlength="80"
            />
            <button type="submit" class="botao principal">Criar mesa</button>
          </form>

          <form class="lista-acoes" (submit)="$event.preventDefault(); abrir(link)">
            <input
              #link
              class="campo-linha"
              placeholder="Cole o link de uma mesa"
              aria-label="Link de uma mesa existente"
              (input)="erro.set('')"
            />
            <button type="submit" class="botao">Abrir</button>
          </form>
          @if (erro()) {
            <p class="lista-erro" role="alert">{{ erro() }}</p>
          }

          <ul class="registro">
            @for (m of mesas.conhecidas(); track m.id) {
              <li class="registro-linha">
                <a class="registro-corpo" [routerLink]="['/mestre/mesa', m.id]">
                  <span class="registro-nome">{{ m.nome || 'Mesa sem nome' }}</span>
                </a>
                <span></span>
                <div class="registro-acoes">
                  @if (confirmando() === m.id && mesas.minhas().has(m.id)) {
                    <span class="aviso-excluir"
                      >Excluir a mesa? (as fichas dos jogadores continuam)</span
                    >
                    <button
                      type="button"
                      class="botao perigo"
                      (click)="mesas.excluir(m.id); confirmando.set(null)"
                    >
                      Excluir
                    </button>
                    <button type="button" class="botao-texto" (click)="confirmando.set(null)">
                      Cancelar
                    </button>
                  } @else if (confirmando() === m.id) {
                    <span class="aviso-excluir"
                      >Tirar da lista? (a mesa continua abrindo pelo link)</span
                    >
                    <button
                      type="button"
                      class="botao perigo"
                      (click)="mesas.esquecer(m.id); confirmando.set(null)"
                    >
                      Tirar
                    </button>
                    <button type="button" class="botao-texto" (click)="confirmando.set(null)">
                      Cancelar
                    </button>
                  } @else {
                    <button type="button" class="botao-texto" (click)="confirmando.set(m.id)">
                      {{ mesas.minhas().has(m.id) ? 'Excluir' : 'Tirar da lista' }}
                    </button>
                  }
                </div>
              </li>
            } @empty {
              <li class="registro-vazio">Nenhuma mesa ainda. Dê um nome e crie a primeira.</li>
            }
          </ul>
        }
      </div>
    </app-casca>
  `,
})
export class MesasPagina {
  protected readonly nuvem = inject(NuvemService);
  protected readonly mesas = inject(MesasService);
  private readonly router = inject(Router);
  protected readonly erro = signal('');
  protected readonly confirmando = signal<string | null>(null);

  protected criar(campo: HTMLInputElement): void {
    const id = this.mesas.criar(campo.value.trim() || 'Mesa sem nome');
    this.router.navigate(['/mestre/mesa', id]);
  }

  protected abrir(campo: HTMLInputElement): void {
    const id = idDaMesaNoTexto(campo.value);
    if (!id) {
      this.erro.set(
        'Isso não parece o link de uma mesa. Ele termina com #/mestre/mesa/ e um código.',
      );
      return;
    }
    this.router.navigate(['/mestre/mesa', id]);
  }
}
