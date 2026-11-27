import { Injectable } from '@angular/core';

/** PDF que acompanha o site só na máquina de quem tem o livro (`public/livros/`, fora do git). */
const URL_DO_SITE = 'livros/livro-do-jogador.pdf';

const BANCO = 'fichas-livros';
const LOJA = 'arquivos';
const CHAVE = 'livro-de-regras';

export interface LivroAberto {
  url: string;
  nome: string;
  /** `navegador`: escolhido aqui e guardado no IndexedDB; `site`: o arquivo de `public/livros`. */
  origem: 'navegador' | 'site';
}

/**
 * O livro de regras em PDF. O livro tem direitos autorais, então não vai junto com o site publicado:
 * cada pessoa escolhe o próprio PDF uma vez e ele fica guardado no navegador dela (IndexedDB, que aguenta
 * arquivos grandes). Na máquina de desenvolvimento, um PDF em `public/livros/` também serve.
 */
@Injectable({ providedIn: 'root' })
export class LivroService {
  private urlAtual: string | undefined;

  /** O livro escolhido neste navegador vale mais que o do site. null = nenhum livro disponível. */
  async abrir(): Promise<LivroAberto | null> {
    const guardado = await this.lerGuardado().catch(() => null);
    if (guardado) {
      if (this.urlAtual) URL.revokeObjectURL(this.urlAtual);
      this.urlAtual = URL.createObjectURL(guardado.arquivo);
      return { url: this.urlAtual, nome: guardado.nome, origem: 'navegador' };
    }
    if (await this.temNoSite())
      return { url: URL_DO_SITE, nome: 'Livro do Jogador', origem: 'site' };
    return null;
  }

  /** Guarda o PDF neste navegador. Lança se não for PDF. */
  async guardar(arquivo: File): Promise<void> {
    if (arquivo.type !== 'application/pdf' && !arquivo.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('O arquivo precisa ser um PDF.');
    }
    const banco = await abrirBanco();
    await pedido(
      banco
        .transaction(LOJA, 'readwrite')
        .objectStore(LOJA)
        .put({ nome: arquivo.name.replace(/\.pdf$/i, ''), arquivo }, CHAVE),
    );
    banco.close();
  }

  /** Esquece o PDF escolhido neste navegador (volta ao do site, se houver). */
  async esquecer(): Promise<void> {
    const banco = await abrirBanco();
    await pedido(banco.transaction(LOJA, 'readwrite').objectStore(LOJA).delete(CHAVE));
    banco.close();
  }

  private async lerGuardado(): Promise<{ nome: string; arquivo: Blob } | null> {
    const banco = await abrirBanco();
    const valor = await pedido<{ nome: string; arquivo: Blob } | undefined>(
      banco.transaction(LOJA, 'readonly').objectStore(LOJA).get(CHAVE),
    );
    banco.close();
    return valor ?? null;
  }

  /** Confere se o PDF existe de verdade (o servidor de desenvolvimento responde o index.html para caminhos que não existem). */
  private async temNoSite(): Promise<boolean> {
    try {
      const resposta = await fetch(URL_DO_SITE, { method: 'HEAD' });
      return resposta.ok && (resposta.headers.get('content-type') ?? '').includes('pdf');
    } catch {
      return false;
    }
  }
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolver, falhar) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA);
    req.onsuccess = () => resolver(req.result);
    req.onerror = () => falhar(req.error);
  });
}

function pedido<T = unknown>(req: IDBRequest): Promise<T> {
  return new Promise((resolver, falhar) => {
    req.onsuccess = () => resolver(req.result as T);
    req.onerror = () => falhar(req.error);
  });
}
