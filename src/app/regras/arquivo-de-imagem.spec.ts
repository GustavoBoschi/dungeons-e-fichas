import { describe, expect, it } from 'vitest';
import { ehImagemEnviada, MAXIMO_DO_ARQUIVO, problemaDoArquivo } from './arquivo-de-imagem';

describe('arquivo do retrato', () => {
  it('aceita JPG, PNG, WebP e GIF até 10 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
      expect(problemaDoArquivo({ type, size: 2_000_000, name: 'a' })).toBeNull();
    }
    expect(problemaDoArquivo({ type: 'image/png', size: MAXIMO_DO_ARQUIVO, name: 'a' })).toBeNull();
  });

  it('recusa arquivo grande, que não é imagem e HEIC (com o motivo)', () => {
    expect(
      problemaDoArquivo({ type: 'image/png', size: MAXIMO_DO_ARQUIVO + 1, name: 'a' }),
    ).toContain('10 MB');
    expect(problemaDoArquivo({ type: 'application/pdf', size: 10, name: 'a.pdf' })).toContain(
      'JPG',
    );
    expect(problemaDoArquivo({ type: '', size: 10, name: 'IMG_0001.HEIC' })).toContain('HEIC');
  });

  it('separa a imagem enviada de um link', () => {
    expect(ehImagemEnviada('data:image/webp;base64,AAAA')).toBe(true);
    expect(ehImagemEnviada('https://exemplo.com/a.png')).toBe(false);
  });
});
