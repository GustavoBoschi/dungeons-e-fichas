/** O que a página de entrar confere antes de chamar o Firebase, e as mensagens dos erros dele em português. */

export interface Cadastro {
  nome: string;
  email: string;
  senha: string;
  confirmacao: string;
}

/** O Firebase pede ao menos 6 letras; 8 é o mínimo que o site aceita. */
export const SENHA_MINIMA = 8;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailValido(email: string): boolean {
  return EMAIL.test(email.trim());
}

/** O primeiro problema do cadastro, ou '' se está tudo certo. */
export function problemaDoCadastro(c: Cadastro): string {
  if (!c.nome.trim()) return 'Escreva como quer ser chamado.';
  if (c.nome.trim().length > 60) return 'O nome pode ter até 60 letras.';
  if (!emailValido(c.email)) return 'Confira o e-mail.';
  return problemaDaSenha(c.senha, c.confirmacao);
}

/** O primeiro problema de uma senha nova (com a repetição), ou ''. */
export function problemaDaSenha(senha: string, confirmacao: string): string {
  if (senha.length < SENHA_MINIMA) return `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`;
  if (senha !== confirmacao) return 'As duas senhas não são iguais.';
  return '';
}

/**
 * A mensagem de um erro do Firebase Authentication (pelo `code`, como "auth/wrong-password"). Entrar com e-mail ou
 * senha errados dá a mesma mensagem para os dois casos: o Firebase não diz qual foi, de propósito.
 */
export function mensagemDoErro(codigo: string | undefined): string {
  switch (codigo) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'E-mail ou senha errados.';
    case 'auth/invalid-email':
      return 'Confira o e-mail.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com esse e-mail. Entre com ela, ou use "Esqueci a senha".';
    case 'auth/weak-password':
      return `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`;
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.';
    case 'auth/unauthorized-domain':
      return 'Este endereço não está autorizado no Firebase (Authentication → Configurações → Domínios autorizados).';
    case 'auth/operation-not-allowed':
      return 'Esse jeito de entrar não está ligado no Firebase (Authentication → Método de login).';
    case 'auth/account-exists-with-different-credential':
      return 'Esse e-mail já tem conta com senha. Entre com o e-mail e a senha.';
    case 'auth/requires-recent-login':
      return 'Por segurança, confirme a sua senha de novo.';
    case 'auth/provider-already-linked':
      return 'Esta conta já tem senha.';
    case 'auth/credential-already-in-use':
      return 'Esse e-mail já é usado por outra conta.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada.';
    default:
      return 'Não deu certo agora. Tente de novo em instantes.';
  }
}

/** A chave do armazenamento do navegador para uma conta: sem conta, a de sempre (`fichas.personagens`). */
export function chaveDaConta(base: string, uid: string | null): string {
  return uid ? `${base}.${uid}` : base;
}

/** O primeiro nome, para a barra ("Gustavo" de "Gustavo Boschi"); sem nome, o começo do e-mail. */
export function nomeCurto(nome: string, email: string): string {
  const primeiro = nome.trim().split(/\s+/)[0];
  return primeiro || email.split('@')[0] || 'Conta';
}
