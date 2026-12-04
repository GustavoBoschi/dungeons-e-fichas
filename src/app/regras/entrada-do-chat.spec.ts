import { describe, expect, it } from 'vitest';
import { lerEntradaDoChat, MAX_MENSAGEM } from './entrada-do-chat';

describe('campo do chat de rolagens', () => {
  it('uma expressão de dados rola', () => {
    expect(lerEntradaDoChat(' 2d6+3 ')).toEqual({ tipo: 'dados', expressao: '2d6+3' });
    expect(lerEntradaDoChat('d20')).toEqual({ tipo: 'dados', expressao: 'd20' });
  });

  it('texto comum vira mensagem', () => {
    expect(lerEntradaDoChat('Vou atacar o goblin!')).toEqual({
      tipo: 'mensagem',
      texto: 'Vou atacar o goblin!',
    });
  });

  it('número sozinho é mensagem, não rolagem', () => {
    expect(lerEntradaDoChat('5')).toEqual({ tipo: 'mensagem', texto: '5' });
  });

  it('/r rola a expressão e avisa se ela não é válida', () => {
    expect(lerEntradaDoChat('/r 1d8+2')).toEqual({ tipo: 'dados', expressao: '1d8+2' });
    expect(lerEntradaDoChat('/rolar 4d6')).toEqual({ tipo: 'dados', expressao: '4d6' });
    expect(lerEntradaDoChat('/r bola de fogo')).toEqual({ tipo: 'dados-invalidos' });
  });

  it('vazio não manda nada; texto longo é cortado', () => {
    expect(lerEntradaDoChat('   ')).toEqual({ tipo: 'vazia' });
    const longo = lerEntradaDoChat('a'.repeat(MAX_MENSAGEM + 50));
    expect(longo.tipo === 'mensagem' && longo.texto.length).toBe(MAX_MENSAGEM);
  });
});
