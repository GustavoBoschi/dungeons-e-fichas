import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BarraApp } from '../../componentes/barra-app';
import { emailValido, problemaDoCadastro, SENHA_MINIMA } from '../../regras/conta';
import { ContaService, ErroDeConta } from '../../servicos/conta.service';

type Modo = 'entrar' | 'criar' | 'esqueci';

/** Só caminhos do próprio site ("/jogador", "/ficha/abc"): `?voltar=` nunca leva para fora nem de volta para cá. */
function destinoSeguro(voltar: string | null): string {
  return voltar &&
    voltar.startsWith('/') &&
    !voltar.startsWith('//') &&
    !voltar.startsWith('/entrar')
    ? voltar
    : '/';
}

/**
 * Entrar, criar conta e recuperar a senha: com o Firebase, é a porta do site (`exigirConta`). Depois de entrar, volta
 * para a página que a pessoa tentou abrir (`?voltar=`).
 */
@Component({
  selector: 'app-entrar',
  imports: [FormsModule, RouterLink, BarraApp],
  template: `
    <app-barra />
    <div class="entrar-pagina">
      <section class="entrar-convite">
        <h1>{{ modo() === 'criar' ? 'Crie a sua conta' : 'Bem-vindo de volta' }}</h1>
        <p>
          {{
            modo() === 'criar'
              ? 'As suas fichas e mesas ficam guardadas na conta, em qualquer computador ou celular.'
              : 'Entre para abrir as suas fichas e mesas.'
          }}
        </p>
      </section>

      <section class="entrar-cartao" aria-live="polite">
        @if (!conta.disponivel) {
          <h2>Contas desligadas</h2>
          <p class="entrar-nota">
            As contas usam o banco online (Firebase), que ainda não foi configurado neste site. As
            fichas continuam funcionando, guardadas neste navegador.
          </p>
          <a class="botao principal entrar-largo" routerLink="/jogador">Ir para os personagens</a>
        } @else if (conta.usuario(); as u) {
          <h2>Você já entrou</h2>
          <p class="entrar-nota">
            Na conta de <b>{{ u.nome || u.email }}</b>{{ u.nome ? ' (' + u.email + ')' : '' }}.
          </p>
          <a class="botao principal entrar-largo" [routerLink]="destino()">Continuar</a>
          <button type="button" class="botao-texto" (click)="sair()">Entrar com outra conta</button>
        } @else {
          @if (modo() !== 'esqueci') {
            <div class="entrar-abas" role="tablist" aria-label="Entrar ou criar conta">
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="modo() === 'entrar'"
                (click)="mudar('entrar')"
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="modo() === 'criar'"
                (click)="mudar('criar')"
              >
                Criar conta
              </button>
            </div>
          }

          <form class="entrar-form" (submit)="$event.preventDefault(); enviar()" novalidate>
            @if (modo() === 'esqueci') {
              <h2>Esqueci a senha</h2>
              <p class="entrar-nota">
                Escreva o e-mail da conta. Vamos mandar um link para você criar uma senha nova.
              </p>
            }
            @if (modo() === 'criar') {
              <label class="entrar-campo">
                <span>Como quer ser chamado</span>
                <input name="nome" autocomplete="name" maxlength="60" [(ngModel)]="nome" />
              </label>
            }
            <label class="entrar-campo">
              <span>E-mail</span>
              <input
                name="email"
                type="email"
                autocomplete="email"
                inputmode="email"
                [(ngModel)]="email"
              />
            </label>
            @if (modo() !== 'esqueci') {
              <label class="entrar-campo">
                <span>
                  Senha
                  @if (modo() === 'entrar') {
                    <button type="button" class="entrar-link" (click)="mudar('esqueci')">
                      Esqueci a senha
                    </button>
                  }
                </span>
                <span class="entrar-senha">
                  <input
                    name="senha"
                    [type]="verSenha() ? 'text' : 'password'"
                    [autocomplete]="modo() === 'criar' ? 'new-password' : 'current-password'"
                    [(ngModel)]="senha"
                  />
                  <button
                    type="button"
                    class="entrar-olho"
                    [attr.aria-pressed]="verSenha()"
                    [attr.aria-label]="verSenha() ? 'Esconder a senha' : 'Mostrar a senha'"
                    (click)="verSenha.set(!verSenha())"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                      @if (verSenha()) {
                        <path d="M4 4l16 16" />
                      }
                    </svg>
                  </button>
                </span>
                @if (modo() === 'criar' && senha && senha.length < SENHA_MINIMA) {
                  <small class="entrar-dica" role="status">
                    A senha precisa ter pelo menos {{ SENHA_MINIMA }} caracteres (faltam
                    {{ SENHA_MINIMA - senha.length }}).
                  </small>
                }
              </label>
            }
            @if (modo() === 'criar') {
              <label class="entrar-campo">
                <span>Repita a senha</span>
                <input
                  name="confirmacao"
                  [type]="verSenha() ? 'text' : 'password'"
                  autocomplete="new-password"
                  [(ngModel)]="confirmacao"
                />
                @if (confirmacao && confirmacao !== senha) {
                  <small class="entrar-dica" role="status"
                    >As duas senhas ainda não são iguais.</small
                  >
                }
              </label>
            }

            @if (erro()) {
              <p class="entrar-erro" role="alert">{{ erro() }}</p>
            }
            @if (aviso()) {
              <p class="entrar-aviso" role="status">{{ aviso() }}</p>
            }

            <button type="submit" class="botao principal entrar-largo" [disabled]="enviando()">
              @switch (modo()) {
                @case ('entrar') {
                  {{ enviando() ? 'Entrando…' : 'Entrar' }}
                }
                @case ('criar') {
                  {{ enviando() ? 'Criando…' : 'Criar conta' }}
                }
                @default {
                  {{ enviando() ? 'Mandando…' : 'Mandar o link' }}
                }
              }
            </button>
            @if (modo() === 'esqueci') {
              <button type="button" class="botao-texto" (click)="mudar('entrar')">
                Voltar para entrar
              </button>
            }
          </form>

          @if (modo() !== 'esqueci') {
            <div class="entrar-ou"><span>ou</span></div>
            <button
              type="button"
              class="botao entrar-google entrar-largo"
              [disabled]="enviando()"
              (click)="google()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8C3.9 20.5 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.8 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1C1.4 8.6 1 10.2 1 12s.4 3.4 1.1 4.9z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2C17.5 2.1 15 1 12 1 7.7 1 3.9 3.5 2.1 7.1l3.7 2.8c.9-2.6 3.3-4.5 6.2-4.5z"
                />
              </svg>
              {{ modo() === 'criar' ? 'Criar conta com o Google' : 'Entrar com o Google' }}
            </button>
          }
        }
      </section>
    </div>
  `,
})
export class EntrarPagina implements OnInit {
  protected readonly conta = inject(ContaService);
  private readonly router = inject(Router);
  protected readonly SENHA_MINIMA = SENHA_MINIMA;
  private readonly rota = inject(ActivatedRoute);

  protected readonly modo = signal<Modo>('entrar');
  protected readonly enviando = signal(false);
  protected readonly erro = signal('');
  protected readonly aviso = signal('');
  protected readonly verSenha = signal(false);
  protected nome = '';
  protected email = '';
  protected senha = '';
  protected confirmacao = '';

  ngOnInit(): void {
    // Já começa a baixar o Firebase: quando a pessoa terminar de digitar, ele está pronto.
    this.conta.iniciar();
    if (this.rota.snapshot.queryParamMap.get('modo') === 'criar') this.modo.set('criar');
  }

  /** Lido na hora: a tela é reaproveitada quando outra página manda para cá com outro `?voltar=`. */
  protected destino(): string {
    return destinoSeguro(this.rota.snapshot.queryParamMap.get('voltar'));
  }

  protected mudar(modo: Modo): void {
    this.modo.set(modo);
    this.erro.set('');
    this.aviso.set('');
  }

  protected async enviar(): Promise<void> {
    this.erro.set('');
    this.aviso.set('');
    const problema =
      this.modo() === 'criar'
        ? problemaDoCadastro({
            nome: this.nome,
            email: this.email,
            senha: this.senha,
            confirmacao: this.confirmacao,
          })
        : !emailValido(this.email)
          ? 'Confira o e-mail.'
          : this.modo() === 'entrar' && !this.senha
            ? 'Escreva a senha.'
            : '';
    if (problema) {
      this.erro.set(problema);
      return;
    }
    await this.rodar(async () => {
      if (this.modo() === 'esqueci') {
        await this.conta.esqueciASenha(this.email);
        this.aviso.set(
          `Se houver uma conta com ${this.email.trim()}, o link chega em instantes. Confira também a caixa de spam.`,
        );
        return;
      }
      if (this.modo() === 'criar') await this.conta.criarConta(this.nome, this.email, this.senha);
      else await this.conta.entrar(this.email, this.senha);
      this.router.navigateByUrl(this.destino());
    });
  }

  protected async google(): Promise<void> {
    this.erro.set('');
    await this.rodar(async () => {
      await this.conta.entrarComGoogle();
      this.router.navigateByUrl(this.destino());
    });
  }

  protected async sair(): Promise<void> {
    await this.conta.sair();
  }

  private async rodar(acao: () => Promise<void>): Promise<void> {
    this.enviando.set(true);
    try {
      await acao();
    } catch (e) {
      this.erro.set(
        e instanceof ErroDeConta ? e.message : 'Não deu certo agora. Tente de novo em instantes.',
      );
    } finally {
      this.enviando.set(false);
    }
  }
}
