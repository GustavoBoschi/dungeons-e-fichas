import { describe, expect, it } from 'vitest';
import { aproximar, limitarRecorte, recorteInicial, tamanhoNaTela, ZOOM_MAXIMO } from './recorte';

const QUADRADO = { largura: 300, altura: 300 };
const LARGO = { largura: 400, altura: 160 };

describe('recorte de imagem', () => {
  it('a imagem cobre o quadro: a deitada pela altura, a em pé pela largura', () => {
    const deitada = tamanhoNaTela(1600, 900, QUADRADO, 1);
    expect(deitada.largura).toBeCloseTo(1600 / 3);
    expect(deitada.altura).toBeCloseTo(300);
    const emPe = tamanhoNaTela(600, 1200, QUADRADO, 1);
    expect(emPe.largura).toBeCloseTo(300);
    expect(emPe.altura).toBeCloseTo(600);
  });

  it('num quadro largo (a capa da mesa), cobre a largura e a altura', () => {
    const t = tamanhoNaTela(1000, 1000, LARGO, 1);
    expect(t.largura).toBeCloseTo(400);
    expect(t.altura).toBeCloseTo(400);
    const r = recorteInicial(1000, 1000, LARGO);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(-120);
  });

  it('começa no meio', () => {
    const r = recorteInicial(1600, 900, QUADRADO);
    expect(r.y).toBe(0);
    expect(r.x).toBeCloseTo((300 - 1600 / 3) / 2);
  });

  it('arrastar além da borda não deixa buraco', () => {
    const r = limitarRecorte({ x: 50, y: -999, zoom: 1 }, 1600, 900, QUADRADO);
    expect(r.x).toBe(0);
    expect(r.y).toBe(0);
    const outro = limitarRecorte({ x: -999, y: 0, zoom: 1 }, 1600, 900, QUADRADO);
    expect(outro.x).toBeCloseTo(300 - 1600 / 3);
  });

  it('o zoom fica entre 1 e o máximo', () => {
    expect(limitarRecorte({ x: 0, y: 0, zoom: 0.2 }, 500, 500, QUADRADO).zoom).toBe(1);
    expect(limitarRecorte({ x: 0, y: 0, zoom: 99 }, 500, 500, QUADRADO).zoom).toBe(ZOOM_MAXIMO);
  });

  it('aproximar mantém parado o ponto do centro', () => {
    const inicio = recorteInicial(500, 500, QUADRADO);
    const r = aproximar(inicio, 2, { x: 150, y: 150 }, 500, 500, QUADRADO);
    const antes = (150 - inicio.x) / tamanhoNaTela(500, 500, QUADRADO, 1).largura;
    const depois = (150 - r.x) / tamanhoNaTela(500, 500, QUADRADO, 2).largura;
    expect(depois).toBeCloseTo(antes);
    expect(r.zoom).toBe(2);
  });
});
