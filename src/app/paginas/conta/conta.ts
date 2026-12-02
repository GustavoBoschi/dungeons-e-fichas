import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BarraApp } from '../../componentes/barra-app';
import { problemaDaSenha, SENHA_MINIMA } from '../../regras/conta';
import { inicialDoNome } from '../../regras/retrato';
import { ContaService, ErroDeConta } from '../../servicos/conta.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';

/** Sua conta: o nome, a troca de senha, sair e excluir a conta (com confirmação dentro da página). */
@Component({
  selector: 'app-conta',
  imports: [FormsModule, RouterLink, BarraApp],
  template: `
    <app-barra />
    <div class="conta-pagina">
      @if (conta.usuario(); as u) {
        <header class="conta-topo">
          <span class="conta-avatar" aria-hidden="true">{{ inicial(u.nome || u.email) }}</span>
          <div>
            <h1>{{ u.nome || 'Sua conta' }}</h1>
            <p class="lista-sub">
              {{ u.email }},
              {{ u.provedor === 'google' ? 'entra com o Google' : 'entra com e-mail e senha' }}
            </p>
          </div>
        </header>

        <div class="conta-resumo">
          <a routerLink="/jogador"
            ><b>{{ fichas.fichas().length }}</b>
            {{ fichas.fichas().length === 1 ? 'ficha' : 'fichas' }}</a
          >
          <a routerLink="/mestre"
            ><b>{{ mesas.conhecidas().length }}</b>
            {{ mesas.conhecidas().length === 1 ? 'mesa' : 'mesas' }}</a
          >
          <span>guardadas na conta, em qualquer computador</span>
        </div>

        <section class="conta-bloco">
          <h2>Nome</h2>
          <form class="conta-linha" (submit)="$event.preventDefault(); salvarNome()">
            <input
              class="campo-linha"
              name="nome"
              maxlength="60"
              autocomplete="name"
              [(ngModel)]="nome"
              aria-label="Como quer ser chamado"
            />
            <button
              type="submit"
              class="botao"
              [disabled]="!nome.trim() || nome.trim() === u.nome || ocupado() === 'nome'"
            >
              {{ ocupado() === 'nome' ? 'Salvando…' : 'Salvar' }}
            </button>
            @if (feito() === 'nome') {
              <span class="conta-ok" role="status">Salvo</span>
            }
          </form>
        </section>

        @if (u.provedor === 'senha') {
          <section class="conta-bloco">
            <h2>Senha</h2>
            <form class="conta-senha" (submit)="$event.preventDefault(); trocarSenha()">
              <label class="entrar-campo">
                <span>Senha atual</span>
                <input
                  type="password"
                  name="atual"
                  autocomplete="current-password"
                  [(ngModel)]="senhaAtual"
                />
              </label>
              <label class="entrar-campo">
                <span>Senha nova</span>
                <input
                  type="password"
                  name="nova"
                  autocomplete="new-password"
                  [(ngModel)]="senhaNova"
                  [placeholder]="'Ao menos ' + SENHA_MINIMA + ' caracteres'"
                />
              </label>
              <label class="entrar-campo">
                <span>Repita a senha nova</span>
                <input
                  type="password"
                  name="repetida"
                  autocomplete="new-password"
                  [(ngModel)]="senhaRepetida"
                />
              </label>
              <div class="conta-linha">
                <button type="submit" class="botao" [disabled]="ocupado() === 'senha'">
                  {{ ocupado() === 'senha' ? 'Trocando…' : 'Trocar a senha' }}
                </button>
                @if (feito() === 'senha') {
                  <span class="conta-ok" role="status">Senha trocada</span>
                }
              </div>
            </form>
          </section>
        }

        @if (erro()) {
          <p class="entrar-erro" role="alert">{{ erro() }}</p>
        }

        <section class="conta-bloco">
          <h2>Sair</h2>
          <p class="conta-nota">
            As fichas da conta saem deste navegador e continuam guardadas na nuvem. Para voltar a
            elas, entre de novo.
          </p>
          <button type="button" class="botao" (click)="sair()">Sair da conta</button>
        </section>

        <section class="conta-bloco conta-perigo">
          <h2>Excluir a conta</h2>
          <p class="conta-nota">
            Apaga a conta e, da nuvem, as suas fichas e as mesas que você criou. Os links delas
            param de funcionar. Não tem volta: exporte antes as fichas que quiser guardar.
          </p>
          @if (excluindo()) {
            <div class="conta-confirmar" role="group" aria-label="Confirmar a exclusão da conta">
              @if (u.provedor === 'senha') {
                <label class="entrar-campo">
                  <span>Confirme com a sua senha</span>
                  <input
                    type="password"
                    name="confirmar"
                    autocomplete="current-password"
                    [(ngModel)]="senhaExcluir"
                  />
                </label>
              } @else {
                <p class="conta-nota">O Google vai pedir para você confirmar quem é.</p>
              }
              <div class="conta-linha">
                <button
                  type="button"
                  class="botao perigo"
                  [disabled]="ocupado() === 'excluir' || (u.provedor === 'senha' && !senhaExcluir)"
                  (click)="excluir()"
                >
                  {{ ocupado() === 'excluir' ? 'Excluindo…' : 'Excluir tudo' }}
                </button>
                <button type="button" class="botao-texto" (click)="excluindo.set(false)">
                  Cancelar
                </button>
              </div>
            </div>
          } @else {
            <button type="button" class="botao perigo" (click)="excluindo.set(true)">
              Excluir a conta
            </button>
          }
        </section>
      } @else if (conta.pronta()) {
        <p class="lista-sub">Você saiu da conta.</p>
      } @else {
        <p class="lista-sub">Carregando a conta…</p>
      }
    </div>
  `,
})
export class ContaPagina {
  protected readonly conta = inject(ContaService);
  protected readonly fichas = inject(FichasService);
  protected readonly mesas = inject(MesasService);
  private readonly router = inject(Router);
  protected readonly SENHA_MINIMA = SENHA_MINIMA;
  protected readonly inicial = inicialDoNome;

  protected readonly ocupado = signal<'' | 'nome' | 'senha' | 'excluir'>('');
  protected readonly feito = signal<'' | 'nome' | 'senha'>('');
  protected readonly erro = signal('');
  protected readonly excluindo = signal(false);
  protected nome = this.conta.usuario()?.nome ?? '';
  protected senhaAtual = '';
  protected senhaNova = '';
  protected senhaRepetida = '';
  protected senhaExcluir = '';

  constructor() {
    this.conta.iniciar();
    // Sem conta (saiu, ou abriu o endereço direto), a página leva para a tela de entrar.
    effect(() => {
      if (this.conta.pronta() && !this.conta.usuario()) {
        this.router.navigate(['/entrar'], { queryParams: { voltar: '/conta' } });
      }
    });
  }

  private async rodar(qual: 'nome' | 'senha' | 'excluir', acao: () => Promise<void>) {
    this.erro.set('');
    this.feito.set('');
    this.ocupado.set(qual);
    try {
      await acao();
      if (qual !== 'excluir') this.feito.set(qual);
    } catch (e) {
      this.erro.set(
        e instanceof ErroDeConta ? e.message : 'Não deu certo agora. Tente de novo em instantes.',
      );
    } finally {
      this.ocupado.set('');
    }
  }

  protected salvarNome(): Promise<void> {
    return this.rodar('nome', () => this.conta.mudarNome(this.nome));
  }

  protected trocarSenha(): Promise<void> {
    const problema = this.senhaAtual
      ? problemaDaSenha(this.senhaNova, this.senhaRepetida)
      : 'Escreva a senha atual.';
    if (problema) {
      this.erro.set(problema);
      return Promise.resolve();
    }
    return this.rodar('senha', async () => {
      await this.conta.mudarSenha(this.senhaAtual, this.senhaNova);
      this.senhaAtual = this.senhaNova = this.senhaRepetida = '';
    });
  }

  protected async sair(): Promise<void> {
    await this.conta.sair();
    this.router.navigate(['/']);
  }

  protected excluir(): Promise<void> {
    return this.rodar('excluir', async () => {
      await this.conta.excluirConta(this.senhaExcluir);
      this.router.navigate(['/']);
    });
  }
}
