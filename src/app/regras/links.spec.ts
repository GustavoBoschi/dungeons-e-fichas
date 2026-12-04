import { describe, expect, it } from 'vitest';
import { idDaFichaNoTexto, idDaMesaNoTexto, linkDaFicha, linkDaMesa, linkDoConvite } from './links';

const ID = '3f2c1a9e-7b4d-4c1e-9a2f-0d8e6b5c4a31';

describe('links', () => {
  it('monta os links com rota em "#"', () => {
    expect(linkDaFicha(ID, 'https://ana.github.io/fichas/')).toBe(
      `https://ana.github.io/fichas/#/ficha/${ID}`,
    );
    expect(linkDaMesa(ID, 'http://localhost:4200/')).toBe(
      `http://localhost:4200/#/mestre/mesa/${ID}`,
    );
    expect(linkDoConvite(ID, 'https://ana.github.io/fichas/')).toBe(
      `https://ana.github.io/fichas/#/convite/${ID}`,
    );
  });

  it('acha o id da ficha no link copiado, com ou sem parâmetros', () => {
    expect(idDaFichaNoTexto(`https://ana.github.io/fichas/#/ficha/${ID}`)).toBe(ID);
    expect(idDaFichaNoTexto(`  http://localhost:4200/#/ficha/${ID}?mesa=abc  `)).toBe(ID);
  });

  it('aceita só o id', () => {
    expect(idDaFichaNoTexto(ID)).toBe(ID);
    expect(idDaFichaNoTexto('lq3k2x9abc12def')).toBe('lq3k2x9abc12def');
  });

  it('recusa texto que não é link nem id', () => {
    expect(idDaFichaNoTexto('')).toBeNull();
    expect(idDaFichaNoTexto('Vutha, a bárbara')).toBeNull();
    expect(idDaFichaNoTexto('https://exemplo.com/')).toBeNull();
    expect(idDaFichaNoTexto('abc')).toBeNull();
  });

  it('não confunde link de mesa com link de ficha', () => {
    expect(idDaMesaNoTexto(linkDaMesa(ID, 'http://x/'))).toBe(ID);
    expect(idDaFichaNoTexto(linkDaMesa(ID, 'http://x/'))).toBeNull();
  });

  it('acha a mesa no link novo, no do convite e no antigo', () => {
    expect(idDaMesaNoTexto(`https://x.io/fichas/#/mesa/${ID}`)).toBe(ID);
    expect(idDaMesaNoTexto(linkDoConvite(ID, 'https://x.io/fichas/'))).toBe(ID);
    expect(idDaMesaNoTexto(`https://x.io/fichas/#/mestre/mesa/${ID}`)).toBe(ID);
    expect(idDaMesaNoTexto(ID)).toBe(ID);
    expect(idDaMesaNoTexto(`https://x.io/fichas/#/ficha/${ID}`)).toBeNull();
  });
});
