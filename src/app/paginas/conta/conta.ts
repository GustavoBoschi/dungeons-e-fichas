import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { problemaDaSenha, SENHA_MINIMA } from '../../regras/conta';
import { inicialDoNome } from '../../regras/retrato';
import { ContaService, ErroDeConta } from '../../servicos/conta.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';

type Acao = 'nome' | 'senha' | 'excluir';

/**
 * Sua conta: à esquerda o cartão de quem entrou (com as fichas, as mesas e "Sair"); à direita o nome, a senha
 * (trocar, ou criar uma para quem entra com o Google) e excluir a conta, com confirmação dentro da página.
 */
@Component({
  selector: 'app-conta',
  imports: [FormsModule, RouterLink, Casca],
  template: `
    <app-casca>
      <div class="conta-pagina">
        @if (conta.usuario(); as u) {
          <aside class="conta-cartao">
            <span class="conta-avatar" aria-hidden="true">{{ inicial(u.nome || u.email) }}</span>
            <h1>{{ u.nome || 'Sua conta' }}</h1>
            <span class="conta-email">{{ u.email }}</span>
            <div class="conta-numeros">
              <a routerLink="/jogador">
                <b>{{ fichas.fichas().length }}</b>
                <small>{{ fichas.fichas().length === 1 ? 'ficha' : 'fichas' }}</small>
              </a>
              <a routerLink="/mestre">
                <b>{{ mesas.conhecidas().length }}</b>
                <small>{{ mesas.conhecidas().length === 1 ? 'mesa' : 'mesas' }}</small>
              </a>
            </div>
            <button type="button" class="botao conta-sair" (click)="sair()">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9" />
              </svg>
              Sair da conta
            </button>
          </aside>

          <div class="conta-ajustes">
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
              @if (erroDe() === 'nome') {
                <p class="entrar-erro" role="alert">{{ erro() }}</p>
              }
            </section>

            <section class="conta-bloco">
              <h2>Senha</h2>
              @if (u.provedor === 'google') {
                <p class="conta-nota">Crie uma senha para entrar também com o e-mail.</p>
              }
              <form class="conta-senha" (submit)="$event.preventDefault(); salvarSenha(u.provedor)">
                @if (u.provedor === 'senha') {
                  <label class="entrar-campo conta-senha-atual">
                    <span>Senha atual</span>
                    <input
                      type="password"
                      name="atual"
                      autocomplete="current-password"
                      [(ngModel)]="senhaAtual"
                    />
                  </label>
                }
                <label class="entrar-campo">
                  <span>Senha nova</span>
                  <input
                    type="password"
                    name="nova"
                    autocomplete="new-password"
                    [(ngModel)]="senhaNova"
                  />
                  @if (senhaNova && senhaNova.length < SENHA_MINIMA) {
                    <small class="entrar-dica" role="status">
                      A senha precisa ter pelo menos {{ SENHA_MINIMA }} caracteres (faltam
                      {{ SENHA_MINIMA - senhaNova.length }}).
                    </small>
                  }
                </label>
                <label class="entrar-campo">
                  <span>Repita a senha nova</span>
                  <input
                    type="password"
                    name="repetida"
                    autocomplete="new-password"
                    [(ngModel)]="senhaRepetida"
                  />
                  @if (senhaRepetida && senhaRepetida !== senhaNova) {
                    <small class="entrar-dica" role="status"
                      >As duas senhas ainda não são iguais.</small
                    >
                  }
                </label>
                <div class="conta-linha conta-senha-pe">
                  <button type="submit" class="botao" [disabled]="ocupado() === 'senha'">
                    @if (ocupado() === 'senha') {
                      Salvando…
                    } @else {
                      {{ u.provedor === 'senha' ? 'Trocar a senha' : 'Criar a senha' }}
                    }
                  </button>
                  @if (feito() === 'senha') {
                    <span class="conta-ok" role="status">Senha salva</span>
                  }
                </div>
              </form>
              @if (erroDe() === 'senha') {
                <p class="entrar-erro" role="alert">{{ erro() }}</p>
              }
            </section>

            <section class="conta-bloco conta-perigo">
              <h2>Excluir a conta</h2>
              <p class="conta-nota">Apaga a conta, as suas fichas e mesas. Não dá para desfazer.</p>
              @if (excluindo()) {
                <div
                  class="conta-confirmar"
                  role="group"
                  aria-label="Confirmar a exclusão da conta"
                >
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
                  }
                  <div class="conta-linha">
                    <button
                      type="button"
                      class="botao perigo"
                      [disabled]="
                        ocupado() === 'excluir' || (u.provedor === 'senha' && !senhaExcluir)
                      "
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
              @if (erroDe() === 'excluir') {
                <p class="entrar-erro" role="alert">{{ erro() }}</p>
              }
            </section>
          </div>
        } @else if (conta.pronta()) {
          <p class="lista-sub">Você saiu da conta.</p>
        } @else {
          <p class="lista-sub">Carregando a conta…</p>
        }
      </div>
    </app-casca>
  `,
})
export class ContaPagina {
  protected readonly conta = inject(ContaService);
  protected readonly fichas = inject(FichasService);
  protected readonly mesas = inject(MesasService);
  private readonly router = inject(Router);
  protected readonly SENHA_MINIMA = SENHA_MINIMA;
  protected readonly inicial = inicialDoNome;

  protected readonly ocupado = signal<'' | Acao>('');
  protected readonly feito = signal<'' | Acao>('');
  protected readonly erro = signal('');
  /** Em qual bloco o erro aparece. */
  protected readonly erroDe = signal<'' | Acao>('');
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

  private mostrarErro(onde: Acao, texto: string): void {
    this.erro.set(texto);
    this.erroDe.set(onde);
  }

  private async rodar(qual: Acao, acao: () => Promise<void>) {
    this.erroDe.set('');
    this.feito.set('');
    this.ocupado.set(qual);
    try {
      await acao();
      if (qual !== 'excluir') this.feito.set(qual);
    } catch (e) {
      this.mostrarErro(
        qual,
        e instanceof ErroDeConta ? e.message : 'Não deu certo agora. Tente de novo em instantes.',
      );
    } finally {
      this.ocupado.set('');
    }
  }

  protected salvarNome(): Promise<void> {
    return this.rodar('nome', () => this.conta.mudarNome(this.nome));
  }

  /** Troca a senha (quem já tem) ou cria uma (quem entra com o Google). */
  protected salvarSenha(provedor: 'senha' | 'google'): Promise<void> {
    const problema =
      provedor === 'senha' && !this.senhaAtual
        ? 'Escreva a senha atual.'
        : problemaDaSenha(this.senhaNova, this.senhaRepetida);
    if (problema) {
      this.feito.set('');
      this.mostrarErro('senha', problema);
      return Promise.resolve();
    }
    return this.rodar('senha', async () => {
      if (provedor === 'senha') await this.conta.mudarSenha(this.senhaAtual, this.senhaNova);
      else await this.conta.criarSenha(this.senhaNova);
      this.senhaAtual = this.senhaNova = this.senhaRepetida = '';
    });
  }

  protected async sair(): Promise<void> {
    await this.conta.sair();
    this.router.navigate(['/entrar']);
  }

  protected excluir(): Promise<void> {
    return this.rodar('excluir', async () => {
      await this.conta.excluirConta(this.senhaExcluir);
      this.router.navigate(['/entrar']);
    });
  }
}
