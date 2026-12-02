import { inject, Injectable, signal } from '@angular/core';
import type { User } from 'firebase/auth';
import { mensagemDoErro } from '../regras/conta';
import { gravarLocal, lerLocal } from './armazenamento';
import { NuvemService } from './nuvem.service';

export interface Usuario {
  uid: string;
  nome: string;
  email: string;
  /** Como entrou: e-mail e senha, ou Google (sem senha para trocar aqui). */
  provedor: 'senha' | 'google';
}

/** A última conta que entrou neste navegador: a barra mostra o nome antes de o Firebase responder. */
const CHAVE = 'fichas.conta';

/** Erro com a mensagem já em português, para a página mostrar como está. */
export class ErroDeConta extends Error {}

/**
 * A conta de quem usa o site (Firebase Authentication). Com o Firebase configurado, toda página pede conta
 * (`exigirConta`, nas rotas): as fichas ficam na nuvem e abrem em qualquer computador em que a pessoa entrar. Sem o
 * Firebase (só no computador de quem desenvolve), não há contas e as fichas ficam no navegador.
 *
 * O SDK de contas só é baixado quando alguém vai entrar ou já tinha entrado aqui.
 */
@Injectable({ providedIn: 'root' })
export class ContaService {
  private readonly nuvem = inject(NuvemService);
  readonly disponivel = this.nuvem.ativa;
  /** A conta que está dentro; null = sem conta. Começa com a última que entrou aqui, até o Firebase confirmar. */
  readonly usuario = signal<Usuario | null>(this.disponivel ? lerLocal<Usuario>(CHAVE) : null);
  /** O Firebase já disse se há alguém dentro (antes disso, `usuario` é só a lembrança deste navegador). */
  readonly pronta = signal(!this.disponivel || lerLocal<Usuario>(CHAVE) === null);
  private iniciada = false;
  private avisarPronta: () => void = () => {};
  /** Resolve quando o Firebase disser se há alguém dentro (na hora, se não há contas ou ninguém entrou aqui). */
  private readonly quandoPronta = new Promise<void>((r) => (this.avisarPronta = r));

  constructor() {
    if (this.pronta()) this.avisarPronta();
    if (this.usuario()) this.iniciar();
  }

  /** Espera o Firebase responder quem está dentro (as rotas esperam antes de decidir se pedem a conta). */
  esperarPronta(): Promise<void> {
    return this.quandoPronta;
  }

  /** Começa a ouvir o Firebase (quem está dentro). Chamado ao abrir a tela de entrar ou com conta lembrada. */
  iniciar(): void {
    if (this.iniciada || !this.disponivel) return;
    this.iniciada = true;
    this.nuvem
      .conectarContas()
      .then(({ fa, auth }) =>
        fa.onAuthStateChanged(auth, (u) => {
          this.definir(u);
          this.pronta.set(true);
          this.avisarPronta();
          // O perfil guardado no navegador pode estar velho (nome trocado em outro computador, conta excluída):
          // pergunta de novo ao Firebase. Sem internet, fica o guardado.
          if (u) {
            fa.reload(u)
              .then(() => this.definir(auth.currentUser))
              .catch(() => {});
          }
        }),
      )
      .catch(() => {
        this.pronta.set(true);
        this.avisarPronta();
      });
  }

  private definir(u: User | null): void {
    const usuario: Usuario | null = u
      ? {
          uid: u.uid,
          nome: u.displayName ?? '',
          email: u.email ?? '',
          provedor: u.providerData.some((p) => p.providerId === 'password') ? 'senha' : 'google',
        }
      : null;
    const atual = this.usuario();
    if (JSON.stringify(atual) !== JSON.stringify(usuario)) this.usuario.set(usuario);
    gravarLocal(CHAVE, usuario);
  }

  /** Roda uma ação do Firebase e troca o erro dele pela mensagem em português. */
  private async tentar<T>(acao: () => Promise<T>): Promise<T> {
    try {
      return await acao();
    } catch (e) {
      throw new ErroDeConta(mensagemDoErro((e as { code?: string })?.code));
    }
  }

  async entrar(email: string, senha: string): Promise<void> {
    this.iniciar();
    const { fa, auth } = await this.nuvem.conectarContas();
    await this.tentar(() => fa.signInWithEmailAndPassword(auth, email.trim(), senha));
  }

  async criarConta(nome: string, email: string, senha: string): Promise<void> {
    this.iniciar();
    const { fa, auth } = await this.nuvem.conectarContas();
    const { user } = await this.tentar(() =>
      fa.createUserWithEmailAndPassword(auth, email.trim(), senha),
    );
    await this.tentar(() => fa.updateProfile(user, { displayName: nome.trim() }));
    this.definir(user);
  }

  async entrarComGoogle(): Promise<void> {
    this.iniciar();
    const { fa, auth } = await this.nuvem.conectarContas();
    await this.tentar(() => fa.signInWithPopup(auth, new fa.GoogleAuthProvider()));
  }

  /** Manda o e-mail para criar uma senha nova. */
  async esqueciASenha(email: string): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    await this.tentar(() => fa.sendPasswordResetEmail(auth, email.trim()));
  }

  async sair(): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    await fa.signOut(auth);
  }

  async mudarNome(nome: string): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    if (!auth.currentUser) return;
    await this.tentar(() => fa.updateProfile(auth.currentUser!, { displayName: nome.trim() }));
    this.definir(auth.currentUser);
  }

  /** Troca a senha; o Firebase pede a senha atual de novo antes. */
  async mudarSenha(atual: string, nova: string): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    const u = auth.currentUser;
    if (!u?.email) return;
    await this.tentar(() =>
      fa.reauthenticateWithCredential(u, fa.EmailAuthProvider.credential(u.email!, atual)),
    );
    await this.tentar(() => fa.updatePassword(u, nova));
  }

  /**
   * Cria uma senha para quem entra com o Google: a conta passa a entrar também com e-mail e senha. O Firebase pede
   * para confirmar com o Google antes, se o login for antigo.
   */
  async criarSenha(nova: string): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    const u = auth.currentUser;
    if (!u?.email) return;
    const credencial = fa.EmailAuthProvider.credential(u.email, nova);
    try {
      await fa.linkWithCredential(u, credencial);
    } catch (e) {
      if ((e as { code?: string })?.code !== 'auth/requires-recent-login') {
        throw new ErroDeConta(mensagemDoErro((e as { code?: string })?.code));
      }
      await this.tentar(() => fa.reauthenticateWithPopup(u, new fa.GoogleAuthProvider()));
      await this.tentar(() => fa.linkWithCredential(u, credencial));
    }
    await this.tentar(() => fa.reload(u));
    this.definir(auth.currentUser);
  }

  /**
   * Exclui a conta e tudo o que é dela na nuvem (fichas e mesas). Pede a senha de novo (ou a janela do Google)
   * antes, como o Firebase exige.
   */
  async excluirConta(senha: string): Promise<void> {
    const { fa, auth } = await this.nuvem.conectarContas();
    const u = auth.currentUser;
    if (!u) return;
    if (this.usuario()?.provedor === 'senha') {
      await this.tentar(() =>
        fa.reauthenticateWithCredential(u, fa.EmailAuthProvider.credential(u.email ?? '', senha)),
      );
    } else {
      await this.tentar(() => fa.reauthenticateWithPopup(u, new fa.GoogleAuthProvider()));
    }
    await this.tentar(() => this.nuvem.excluirTudoDoDono(u.uid));
    await this.tentar(() => fa.deleteUser(u));
  }
}
