import { describe, expect, it } from 'vitest';
import { linkDo5eTools, mostrarCartaoDo5eTools } from './cinco-e-tools';

describe('cartão do 5e.tools nos catálogos', () => {
  it('aparece quando o nome buscado não está no livro', () => {
    expect(mostrarCartaoDo5eTools('Kobold', [])).toBe(true);
    expect(mostrarCartaoDo5eTools('bola', ['Bola de Fogo', 'Fireball'])).toBe(true);
  });

  it('some quando o nome exato está nos resultados, em português ou inglês', () => {
    expect(mostrarCartaoDo5eTools('bola de fogo', ['Bola de Fogo', 'Fireball'])).toBe(false);
    expect(mostrarCartaoDo5eTools('FIREBALL', ['Bola de Fogo', 'Fireball'])).toBe(false);
    expect(mostrarCartaoDo5eTools('misseis magicos', ['Mísseis Mágicos'])).toBe(false);
  });

  it('não aparece com menos de três letras', () => {
    expect(mostrarCartaoDo5eTools('ko', [])).toBe(false);
    expect(mostrarCartaoDo5eTools('   ', [])).toBe(false);
  });

  it('o link leva a busca com o termo', () => {
    expect(linkDo5eTools(' Kobold ')).toBe('https://5e.tools/search.html?q=Kobold');
    expect(linkDo5eTools('Booming Blade')).toBe('https://5e.tools/search.html?q=Booming%20Blade');
  });

  it('o link direto pede a página do primeiro resultado', () => {
    expect(linkDo5eTools('Kobold', true)).toBe('https://5e.tools/search.html?q=Kobold&lucky');
  });
});
