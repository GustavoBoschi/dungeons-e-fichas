import { describe, expect, it } from 'vitest';
import { personagemVazio } from '../modelos/personagem';
import {
  chaveDaConta,
  emailValido,
  mensagemDoErro,
  nomeCurto,
  problemaDaSenha,
  problemaDoCadastro,
} from './conta';
import { juntarFichas } from './juntar-fichas';

describe('conta', () => {
  const ok = { nome: 'Gus', email: 'gus@exemplo.com', senha: '12345678', confirmacao: '12345678' };

  it('confere o cadastro', () => {
    expect(problemaDoCadastro(ok)).toBe('');
    expect(problemaDoCadastro({ ...ok, nome: '  ' })).toMatch(/chamado/);
    expect(problemaDoCadastro({ ...ok, email: 'gus@' })).toMatch(/e-mail/);
    expect(problemaDoCadastro({ ...ok, senha: '123', confirmacao: '123' })).toMatch(/8/);
    expect(problemaDoCadastro({ ...ok, confirmacao: '12345679' })).toMatch(/iguais/);
    expect(problemaDaSenha('abcdefgh', 'abcdefgh')).toBe('');
    expect(emailValido(' a@b.co ')).toBe(true);
  });

  it('traduz os erros do Firebase', () => {
    expect(mensagemDoErro('auth/invalid-credential')).toBe('E-mail ou senha errados.');
    expect(mensagemDoErro('auth/email-already-in-use')).toMatch(/Já existe/);
    expect(mensagemDoErro('auth/popup-closed-by-user')).toBe('');
    expect(mensagemDoErro('qualquer-outro')).toMatch(/Tente de novo/);
  });

  it('separa o armazenamento por conta e encurta o nome', () => {
    expect(chaveDaConta('fichas.personagens', null)).toBe('fichas.personagens');
    expect(chaveDaConta('fichas.personagens', 'abc')).toBe('fichas.personagens.abc');
    expect(nomeCurto('Gustavo Boschi', 'g@x.com')).toBe('Gustavo');
    expect(nomeCurto('', 'mestre@x.com')).toBe('mestre');
  });
});

describe('juntar fichas do navegador com as da conta', () => {
  const ficha = (id: string, criadoEm: number, atualizadoEm: number, nome = id) => ({
    ...personagemVazio(),
    id,
    nome,
    criadoEm,
    atualizadoEm,
  });

  it('vale a gravada por último e sobe o que é mais novo aqui', () => {
    const r = juntarFichas(
      [ficha('a', 1, 50, 'a-local'), ficha('b', 2, 10, 'b-local')],
      [ficha('a', 1, 40, 'a-nuvem'), ficha('b', 2, 20, 'b-nuvem')],
      [],
      true,
    );
    expect(r.lista.map((p) => p.nome)).toEqual(['a-local', 'b-nuvem']);
    expect(r.subir.map((p) => p.id)).toEqual(['a']);
  });

  it('traz o que foi criado em outro computador, na ordem de criação', () => {
    const r = juntarFichas([ficha('b', 2, 2)], [ficha('a', 1, 1), ficha('b', 2, 2)], [], true);
    expect(r.lista.map((p) => p.id)).toEqual(['a', 'b']);
    expect(r.subir).toEqual([]);
    expect(r.vistas).toEqual(['a', 'b']);
  });

  it('ficha só daqui sobe; se a nuvem já a teve, foi excluída em outro computador', () => {
    const nova = juntarFichas([ficha('c', 3, 3)], [], [], true);
    expect(nova.lista.map((p) => p.id)).toEqual(['c']);
    expect(nova.subir.map((p) => p.id)).toEqual(['c']);

    const excluida = juntarFichas([ficha('c', 3, 3)], [], ['c'], true);
    expect(excluida.lista).toEqual([]);
    expect(excluida.subir).toEqual([]);
  });

  it('o cache do navegador não exclui nada (pode estar incompleto)', () => {
    const r = juntarFichas([ficha('c', 3, 3)], [], ['c'], false);
    expect(r.lista.map((p) => p.id)).toEqual(['c']);
    expect(r.subir).toEqual([]);
    expect(r.vistas).toEqual(['c']);
  });
});
