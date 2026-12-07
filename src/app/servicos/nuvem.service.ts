import { Inimigo, normalizarInimigo } from '../modelos/inimigo';
import { EntradaDeIniciativa } from '../regras/iniciativa';
import { Injectable, signal } from '@angular/core';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { FIREBASE_CONFIG } from '../firebase.config';
import { normalizarPersonagem, novoId, Personagem } from '../modelos/personagem';
import { apagarLocal, gravarLocal, lerLocal } from './armazenamento';
import type { Rolagem } from './rolagens.service';

export type Cancelar = () => void;

export interface FichaRemota {
  personagem: Personagem;
  /** A gravação veio desta própria aba (o Firestore devolve até o que acabamos de gravar). */
  daSessao: boolean;
  /** Mesa em que o mestre pôs a ficha (é por ela que o jogador entra nas câmeras). */
  mesa: string | null;
}

export interface MesaRemota {
  id: string;
  nome: string;
  fichas: string[];
  /** A conta do mestre (quem criou a mesa); '' = mesa antiga, sem dono. */
  dono: string;
  /** A capa (`data:`, recortada larga); '' = sem capa. */
  imagem?: string;
}

/** Quem está na chamada de câmeras de uma mesa. */
export interface PresencaRemota {
  id: string;
  nome: string;
  camera: boolean;
  /** Relógio de quem gravou, renovado a cada poucos segundos enquanto a aba está aberta. */
  vivo: number;
  /** Ficha de quem entrou pela ficha (a mesa põe a câmera no lugar dessa ficha); '' = o mestre ou sem ficha. */
  ficha: string;
  /** O navegador de onde veio: a mesma pessoa que entra de novo deixa presenças velhas, que ele identifica. */
  aparelho: string;
  /** A conta de quem gravou (as regras garantem); '' = presença antiga. */
  uid: string;
}

export type TipoSinal = 'oferta' | 'resposta' | 'ice';

/** Mensagem de conexão entre dois navegadores (WebRTC): oferta, resposta e caminhos de rede. */
export interface Sinal {
  de: string;
  para: string;
  tipo: TipoSinal;
  dados: unknown;
  quando: number;
}

interface Conexao {
  app: FirebaseApp;
  fs: typeof import('firebase/firestore');
  db: Firestore;
  fa: typeof import('firebase/auth');
  auth: Auth;
}

export interface ConexaoDeContas {
  fa: typeof import('firebase/auth');
  auth: Auth;
}

/**
 * Para testar contas e regras sem um projeto de verdade: em localhost, com `fichas.emulador = true` no
 * armazenamento do navegador (ou abrindo com `?emulador=1`), o site fala com os emuladores do Firebase (`firebase emulators:start`, Firestore na
 * porta 8085 e Authentication na 9099) num projeto de demonstração. Fora de localhost isso nunca liga.
 */
function usarEmulador(): boolean {
  if (typeof location === 'undefined' || !['localhost', '127.0.0.1'].includes(location.hostname)) {
    return false;
  }
  // `?emulador=1` no endereço liga e `?emulador=0` desliga, sem precisar do console do navegador.
  const pedido = new URLSearchParams(location.search).get('emulador');
  if (pedido === '1') gravarLocal('fichas.emulador', true);
  if (pedido === '0') apagarLocal('fichas.emulador');
  return lerLocal<boolean>('fichas.emulador') === true;
}

const EMULADOR = usarEmulador();
const CONFIGURACAO: FirebaseOptions | null = EMULADOR
  ? { apiKey: 'demo-chave', authDomain: 'localhost', projectId: 'demo-fichas' }
  : FIREBASE_CONFIG;

/**
 * Conversa com o Firestore. Só os serviços de dados usam esta classe; as páginas não sabem que ela existe,
 * exceto para mostrar se a nuvem está ligada e o último erro.
 *
 * Formato no banco:
 * - `fichas/{id}`: `{ json, nome, sessao, atualizadoEm }` (a ficha vai como texto JSON: o Firestore não guarda
 *   `undefined` nem listas dentro de listas, e assim o formato da ficha pode mudar sem mexer aqui);
 * - `fichas/{id}/rolagens/{id}`: `{ json, quando }`;
 * - `fichas/{id}/entregas/{id}`: `{ item, de, deNome, uid, quando }`, itens que outra ficha da mesma mesa entregou
 *   (só o dono da ficha que recebe lê; ao abrir a ficha, o item entra no inventário e a entrega é apagada);
 * - `mesas/{id}`: `{ nome, fichas: [ids], criadaEm, imagem? }`;
 * - `mesas/{id}/inimigos/{id}`: `{ json, nome, atualizadoEm }`, as fichas de inimigo (só o mestre lê e grava);
 * - `mesas/{id}/iniciativa/{id}`: `{ nome, valor, tipo, uid, quando }`, a ordem do combate (todos da mesa leem; o
 *   jogador grava a linha da ficha dele, cujo id é o da ficha; o mestre grava todas);
 * - `mesas/{id}/camera/{participante}`: `{ nome, camera, vivo }` (quem está na chamada);
 * - `mesas/{id}/sinais/{auto}`: `{ de, para, tipo, dados, quando }` (apagados ao serem lidos).
 *
 * `fichas/{id}` também guarda `mesa` quando o mestre põe a ficha numa mesa; por isso a ficha é gravada com
 * `merge` (o jogador salvando não apaga a mesa).
 *
 * `fichas/{id}` e `mesas/{id}` nascem com `dono` (o uid de quem as criou), que não muda. O dono lista as suas pelo
 * `dono`; os outros só abrem pelo link.
 *
 * Os ids são aleatórios e as regras não deixam listar as coleções: quem tem o link lê e edita.
 */
/** Quantas vezes a escuta dos inimigos tenta de novo quando o servidor ainda não conhece a mesa recém-criada. */
const TENTATIVAS_DOS_INIMIGOS = 5;

@Injectable({ providedIn: 'root' })
export class NuvemService {
  readonly ativa = CONFIGURACAO !== null;
  /** Falando com os emuladores locais (só em testes). */
  readonly emulador = EMULADOR;
  /** Marca as gravações desta aba, para não reaplicar o que nós mesmos gravamos. */
  readonly sessao = novoId();
  readonly erro = signal('');
  private conexao: Promise<Conexao> | undefined;

  /** O SDK (banco e contas) só é baixado quando a nuvem é usada: sem configuração o site continua leve. */
  private conectar(): Promise<Conexao> {
    this.conexao ??= (async () => {
      if (!CONFIGURACAO) throw new Error('Firebase não configurado.');
      const [{ initializeApp }, fs, fa] = await Promise.all([
        import('firebase/app'),
        import('firebase/firestore'),
        import('firebase/auth'),
      ]);
      const app = initializeApp(CONFIGURACAO);
      let db: Firestore;
      try {
        // Cache no navegador: a ficha abre na hora e as mudanças feitas sem internet sobem depois.
        db = fs.initializeFirestore(app, {
          localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
        });
      } catch {
        db = fs.getFirestore(app);
      }
      if (EMULADOR) fs.connectFirestoreEmulator(db, '127.0.0.1', 8085);
      const auth = fa.getAuth(app);
      if (EMULADOR) {
        fa.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      }
      auth.languageCode = 'pt-BR';
      // As regras pedem conta: nada vai ao banco antes de o Firebase saber quem está dentro.
      await auth.authStateReady();
      return { app, fs, db, fa, auth };
    })();
    return this.conexao;
  }

  /** O uid de quem está dentro; null = ninguém (ou sem nuvem). */
  async contaAtual(): Promise<string | null> {
    if (!this.ativa) return null;
    const { auth } = await this.conectar();
    return auth.currentUser?.uid ?? null;
  }

  /** O Authentication (contas), na mesma conexão do banco. */
  conectarContas(): Promise<ConexaoDeContas> {
    return this.conectar().then(({ fa, auth }) => ({ fa, auth }));
  }

  private falhou(e: unknown): void {
    const codigo = (e as { code?: string })?.code;
    if (codigo === 'permission-denied') {
      this.erro.set(
        'O Firebase recusou o acesso. Confira se as regras de firestore.rules foram publicadas.',
      );
    } else if (codigo === 'unavailable') {
      this.erro.set('Sem conexão com o Firebase. As mudanças sobem quando a internet voltar.');
    } else {
      this.erro.set(`Erro no Firebase: ${(e as Error)?.message ?? e}`);
    }
    console.error(e);
  }

  /** Grava sem esperar a confirmação do servidor (sem internet, ela fica na fila do Firestore). */
  private gravar(acao: (c: Conexao) => Promise<unknown>): Promise<void> {
    if (!this.ativa) return Promise.resolve();
    return this.conectar()
      .then(acao)
      .then(() => this.erro.set(''))
      .catch((e) => this.falhou(e));
  }

  /** Começa a ouvir assim que a conexão abrir; o cancelamento vale mesmo antes disso. */
  private ouvir(iniciar: (c: Conexao) => Cancelar): Cancelar {
    if (!this.ativa) return () => {};
    let cancelar: Cancelar | undefined;
    let cancelado = false;
    this.conectar()
      .then((c) => {
        if (!cancelado) cancelar = iniciar(c);
      })
      .catch((e) => this.falhou(e));
    return () => {
      cancelado = true;
      cancelar?.();
    };
  }

  // Fichas --------------------------------------------------------------------------

  /**
   * `dono`: o uid da conta, nas fichas da própria pessoa (as regras exigem o dono ao criar e não deixam trocá-lo). Na
   * ficha de outro jogador vai sem dono, e o `merge` mantém o que ela tem.
   */
  gravarFicha(p: Personagem, dono: string | null = null): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.setDoc(
        fs.doc(db, 'fichas', p.id),
        {
          json: JSON.stringify(p),
          nome: p.nome,
          sessao: this.sessao,
          atualizadoEm: fs.serverTimestamp(),
          ...(dono ? { dono } : {}),
        },
        { merge: true },
      ),
    );
  }

  /**
   * As fichas da conta, ao vivo. `doServidor` = a lista veio do servidor (completa); do cache, pode faltar algo.
   * O cache do Firestore faz a lista abrir sem internet.
   */
  observarFichasDoDono(
    uid: string,
    aoMudar: (lista: Personagem[], doServidor: boolean, mesas: Record<string, string>) => void,
  ): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.query(fs.collection(db, 'fichas'), fs.where('dono', '==', uid)),
        { includeMetadataChanges: true },
        (snap) => {
          const lista: Personagem[] = [];
          const mesas: Record<string, string> = {};
          for (const d of snap.docs) {
            try {
              lista.push(normalizarPersonagem(JSON.parse(d.data()['json'])));
              const mesa = d.data()['mesa'];
              if (typeof mesa === 'string' && mesa) mesas[d.id] = mesa;
            } catch {
              // Uma ficha estragada não derruba a lista.
            }
          }
          aoMudar(lista, !snap.metadata.fromCache, mesas);
        },
        (e) => this.falhou(e),
      ),
    );
  }

  /** Marca (ou desmarca, com null) a mesa em que a ficha está. */
  ligarFichaAMesa(fichaId: string, mesaId: string | null): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.updateDoc(fs.doc(db, 'fichas', fichaId), { mesa: mesaId ?? fs.deleteField() }),
    );
  }

  excluirFicha(id: string): Promise<void> {
    return this.gravar(({ fs, db }) => fs.deleteDoc(fs.doc(db, 'fichas', id)));
  }

  /** `null` = a ficha não existe no banco (só avisado depois de perguntar ao servidor). */
  observarFicha(id: string, aoMudar: (ficha: FichaRemota | null) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.doc(db, 'fichas', id),
        (snap) => {
          if (!snap.exists()) {
            // "Não existe" vindo só do cache pode ser apenas uma ficha ainda não baixada.
            if (!snap.metadata.fromCache) aoMudar(null);
            return;
          }
          const dados = snap.data();
          try {
            aoMudar({
              personagem: normalizarPersonagem(JSON.parse(dados['json'])),
              daSessao: dados['sessao'] === this.sessao,
              mesa: typeof dados['mesa'] === 'string' ? dados['mesa'] : null,
            });
          } catch (e) {
            this.falhou(e);
          }
        },
        (e) => this.falhou(e),
      ),
    );
  }

  // Rolagens ------------------------------------------------------------------------

  /**
   * Deixa um item na ficha de outra pessoa da mesma mesa. Diferente das outras gravações, uma recusa volta como
   * erro: quem entrega só tira o item do próprio inventário depois que a entrega foi aceita pelo banco.
   */
  async gravarEntrega(para: string, de: string, deNome: string, item: unknown): Promise<void> {
    if (!this.ativa) throw new Error('A entrega precisa do banco online.');
    const { fs, db, auth } = await this.conectar();
    await fs.setDoc(fs.doc(db, 'fichas', para, 'entregas', crypto.randomUUID()), {
      item: JSON.stringify(item),
      de,
      deNome,
      uid: auth.currentUser?.uid ?? '',
      quando: Date.now(),
    });
  }

  /** Os ids das entregas que esperam na ficha (só o dono dela consegue ouvir). */
  observarEntregas(fichaId: string, aoMudar: (ids: string[]) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.collection(db, 'fichas', fichaId, 'entregas'),
        (snap) => aoMudar(snap.docs.map((d) => d.id)),
        (e) => this.falhou(e),
      ),
    );
  }

  /**
   * Recebe uma entrega: lê e apaga na mesma transação, então só um aparelho fica com o item (a ficha pode estar
   * aberta em dois). Já recebida por outro aparelho, null.
   */
  async receberEntrega(
    fichaId: string,
    id: string,
  ): Promise<{ item: unknown; deNome: string } | null> {
    const { fs, db } = await this.conectar();
    const ref = fs.doc(db, 'fichas', fichaId, 'entregas', id);
    return fs.runTransaction(db, async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists()) return null;
      t.delete(ref);
      const dados = snap.data();
      let item: unknown = null;
      try {
        item = JSON.parse(String(dados['item']));
      } catch {
        // Uma entrega estragada some sem virar item.
      }
      return { item, deNome: typeof dados['deNome'] === 'string' ? dados['deNome'] : '' };
    });
  }

  gravarRolagem(fichaId: string, r: Rolagem): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.setDoc(fs.doc(db, 'fichas', fichaId, 'rolagens', r.id), {
        json: JSON.stringify(r),
        quando: r.quando,
      }),
    );
  }

  /** As últimas `limite` rolagens da ficha, da mais antiga para a mais nova. */
  /**
   * O histórico de rolagens de uma ficha. Quem rolou é a própria ficha: o nome mostrado vem do `nome` do documento da
   * ficha (que só o dono muda), não do texto da rolagem, que o navegador de quem a gravou poderia preencher com o nome
   * de outro personagem. Por isso a lista só sai depois de chegarem as duas coisas.
   */
  observarRolagens(fichaId: string, aoMudar: (lista: Rolagem[]) => void, limite = 100): Cancelar {
    return this.ouvir(({ fs, db }) => {
      let nome: string | null = null;
      let lista: Rolagem[] | null = null;
      const entregar = () => {
        if (nome === null || lista === null) return;
        const quem = nome || 'Sem nome';
        aoMudar(lista.map((r) => ({ ...r, personagem: quem })));
      };
      const pararFicha = fs.onSnapshot(
        fs.doc(db, 'fichas', fichaId),
        (snap) => {
          const dados = snap.data();
          nome = typeof dados?.['nome'] === 'string' ? dados['nome'] : '';
          entregar();
        },
        (e) => this.falhou(e),
      );
      const pararRolagens = fs.onSnapshot(
        fs.query(
          fs.collection(db, 'fichas', fichaId, 'rolagens'),
          fs.orderBy('quando'),
          fs.limitToLast(limite),
        ),
        (snap) => {
          const nova: Rolagem[] = [];
          for (const d of snap.docs) {
            try {
              // Só o que a rolagem pode dizer de si: o resultado e o rótulo. Ficha e nome vêm de fora.
              const { mestre: _, ...rolagem } = JSON.parse(d.data()['json']) as Rolagem & {
                mestre?: unknown;
              };
              nova.push({ ...rolagem, fichaId });
            } catch {
              // Uma rolagem estragada não derruba as outras.
            }
          }
          lista = nova;
          entregar();
        },
        (e) => this.falhou(e),
      );
      return () => {
        pararFicha();
        pararRolagens();
      };
    });
  }

  // Mesas ---------------------------------------------------------------------------

  criarMesa(nome: string, dono: string | null = null): string {
    const id = novoId();
    this.gravar(({ fs, db }) =>
      fs.setDoc(fs.doc(db, 'mesas', id), {
        nome,
        fichas: [],
        criadaEm: Date.now(),
        ...(dono ? { dono } : {}),
      }),
    );
    return id;
  }

  /** As mesas da conta (id e nome), ao vivo. */
  observarMesasDoDono(uid: string, aoMudar: (lista: MesaRemota[]) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.query(fs.collection(db, 'mesas'), fs.where('dono', '==', uid)),
        (snap) =>
          aoMudar(
            snap.docs.map((d) => ({
              id: d.id,
              nome: typeof d.data()['nome'] === 'string' ? d.data()['nome'] : '',
              fichas: [],
              dono: uid,
            })),
          ),
        (e) => this.falhou(e),
      ),
    );
  }

  /** Apaga tudo o que é da conta (fichas e mesas), antes de excluir a conta. */
  async excluirTudoDoDono(uid: string): Promise<void> {
    const { fs, db } = await this.conectar();
    for (const colecao of ['fichas', 'mesas']) {
      const snap = await fs.getDocs(
        fs.query(fs.collection(db, colecao), fs.where('dono', '==', uid)),
      );
      await Promise.all(snap.docs.map((d) => fs.deleteDoc(d.ref)));
    }
  }

  observarMesa(id: string, aoMudar: (mesa: MesaRemota | null) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.doc(db, 'mesas', id),
        (snap) => {
          if (!snap.exists()) {
            if (!snap.metadata.fromCache) aoMudar(null);
            return;
          }
          const dados = snap.data();
          const fichas = Array.isArray(dados['fichas'])
            ? dados['fichas'].filter((f): f is string => typeof f === 'string')
            : [];
          aoMudar({
            id,
            nome: typeof dados['nome'] === 'string' ? dados['nome'] : '',
            fichas,
            dono: typeof dados['dono'] === 'string' ? dados['dono'] : '',
            imagem:
              typeof dados['imagem'] === 'string' && dados['imagem'].startsWith('data:image/')
                ? dados['imagem']
                : '',
          });
        },
        (e) => this.falhou(e),
      ),
    );
  }

  /** Só o dono exclui (as regras recusam os outros). */
  excluirMesa(id: string): Promise<void> {
    return this.gravar(({ fs, db }) => fs.deleteDoc(fs.doc(db, 'mesas', id)));
  }

  renomearMesa(id: string, nome: string): Promise<void> {
    return this.gravar(({ fs, db }) => fs.updateDoc(fs.doc(db, 'mesas', id), { nome }));
  }

  /** A capa da mesa ('' tira). Só o mestre (as regras recusam os outros). */
  definirImagemDaMesa(id: string, imagem: string): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.updateDoc(fs.doc(db, 'mesas', id), { imagem: imagem || fs.deleteField() }),
    );
  }

  // Inimigos da mesa (só o mestre) ---------------------------------------------------

  /**
   * Logo depois de criar a mesa, ela pode existir só no cache deste navegador: o painel já sabe que é o mestre, mas o
   * servidor ainda não tem a mesa e recusa a leitura (e a escuta recusada para de vez). Por isso a recusa é tentada de
   * novo algumas vezes, com uma pausa, antes de virar aviso.
   */
  observarInimigos(mesaId: string, aoMudar: (lista: Inimigo[]) => void): Cancelar {
    let cancelar: Cancelar = () => {};
    let cancelado = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const abrir = (tentativa: number) => {
      cancelar = this.ouvir(({ fs, db }) =>
        fs.onSnapshot(
          fs.collection(db, 'mesas', mesaId, 'inimigos'),
          (snap) => {
            const lista: Inimigo[] = [];
            for (const d of snap.docs) {
              try {
                lista.push({ ...normalizarInimigo(JSON.parse(d.data()['json'])), id: d.id });
              } catch {
                // Um inimigo estragado não derruba os outros.
              }
            }
            aoMudar(lista.sort((a, b) => a.criadoEm - b.criadoEm));
          },
          (e) => {
            const recusa = (e as { code?: string })?.code === 'permission-denied';
            if (recusa && tentativa < TENTATIVAS_DOS_INIMIGOS && !cancelado) {
              espera = setTimeout(() => !cancelado && abrir(tentativa + 1), 1500);
            } else {
              this.falhou(e);
            }
          },
        ),
      );
    };
    abrir(1);
    return () => {
      cancelado = true;
      clearTimeout(espera);
      cancelar();
    };
  }

  gravarInimigo(mesaId: string, inimigo: Inimigo): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.setDoc(fs.doc(db, 'mesas', mesaId, 'inimigos', inimigo.id), {
        json: JSON.stringify(inimigo),
        nome: inimigo.nome.slice(0, 120),
        atualizadoEm: Date.now(),
      }),
    );
  }

  apagarInimigo(mesaId: string, id: string): Promise<void> {
    return this.gravar(({ fs, db }) => fs.deleteDoc(fs.doc(db, 'mesas', mesaId, 'inimigos', id)));
  }

  // Iniciativa da mesa ---------------------------------------------------------------

  observarIniciativa(mesaId: string, aoMudar: (lista: EntradaDeIniciativa[]) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.collection(db, 'mesas', mesaId, 'iniciativa'),
        (snap) =>
          aoMudar(
            snap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                nome: typeof x['nome'] === 'string' ? x['nome'] : '',
                valor: typeof x['valor'] === 'number' ? x['valor'] : null,
                tipo: x['tipo'] === 'inimigo' ? 'inimigo' : 'ficha',
                quando: typeof x['quando'] === 'number' ? x['quando'] : 0,
              };
            }),
          ),
        (e) => this.falhou(e),
      ),
    );
  }

  /** Uma linha da iniciativa: o jogador só a da ficha dele (com o nome dela); o mestre, qualquer uma. */
  gravarIniciativa(
    mesaId: string,
    id: string,
    nome: string,
    valor: number | null,
    tipo: 'ficha' | 'inimigo',
  ): Promise<void> {
    return this.gravar(async ({ fs, db, auth }) => {
      // A linha de um personagem leva o nome exato do documento da ficha (as regras conferem), não o que a tela mostra
      // ("Sem nome", um nome ainda não gravado).
      let nomeGravado = nome;
      if (tipo === 'ficha') {
        const ficha = await fs.getDoc(fs.doc(db, 'fichas', id)).catch(() => null);
        const doBanco = ficha?.data()?.['nome'];
        if (typeof doBanco === 'string') nomeGravado = doBanco;
      }
      await fs.setDoc(fs.doc(db, 'mesas', mesaId, 'iniciativa', id), {
        nome: nomeGravado.slice(0, 120),
        valor,
        tipo,
        uid: auth.currentUser?.uid ?? '',
        quando: Date.now(),
      });
    });
  }

  apagarIniciativa(mesaId: string, ids: readonly string[]): Promise<void> {
    return this.gravar(async ({ fs, db }) => {
      const lote = fs.writeBatch(db);
      for (const id of ids) lote.delete(fs.doc(db, 'mesas', mesaId, 'iniciativa', id));
      await lote.commit();
    });
  }

  adicionarFichaNaMesa(mesaId: string, fichaId: string): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.updateDoc(fs.doc(db, 'mesas', mesaId), { fichas: fs.arrayUnion(fichaId) }),
    );
  }

  removerFichaDaMesa(mesaId: string, fichaId: string): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.updateDoc(fs.doc(db, 'mesas', mesaId), { fichas: fs.arrayRemove(fichaId) }),
    );
  }

  // Chamada de câmeras ----------------------------------------------------------------
  // O vídeo vai direto de navegador para navegador; o banco só serve para eles se acharem.

  /** Entra na chamada ou renova a presença (`vivo`). */
  marcarPresenca(
    mesaId: string,
    id: string,
    nome: string,
    camera: boolean,
    ficha = '',
    aparelho = '',
  ): Promise<void> {
    return this.gravar(({ fs, db, auth }) =>
      fs.setDoc(fs.doc(db, 'mesas', mesaId, 'camera', id), {
        nome,
        camera,
        vivo: Date.now(),
        uid: auth.currentUser?.uid ?? '',
        ...(ficha ? { ficha } : {}),
        ...(aparelho ? { aparelho } : {}),
      }),
    );
  }

  /**
   * Apaga a presença de outra pessoa que parou de renovar (aba fechada sem avisar). As regras só deixam depois de
   * 10 minutos pelo relógio do servidor; antes disso a recusa é esperada e não vira erro na tela.
   */
  async apagarPresencaVelha(mesaId: string, id: string): Promise<void> {
    if (!this.ativa) return;
    try {
      const { fs, db } = await this.conectar();
      await fs.deleteDoc(fs.doc(db, 'mesas', mesaId, 'camera', id));
    } catch {
      // Ainda não passou o tempo no relógio do servidor: fica para a próxima vez.
    }
  }

  removerPresenca(mesaId: string, id: string): Promise<void> {
    return this.gravar(({ fs, db }) => fs.deleteDoc(fs.doc(db, 'mesas', mesaId, 'camera', id)));
  }

  observarPresencas(mesaId: string, aoMudar: (lista: PresencaRemota[]) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.collection(db, 'mesas', mesaId, 'camera'),
        (snap) =>
          aoMudar(
            snap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                nome: typeof x['nome'] === 'string' ? x['nome'] : '',
                camera: x['camera'] === true,
                vivo: typeof x['vivo'] === 'number' ? x['vivo'] : 0,
                ficha: typeof x['ficha'] === 'string' ? x['ficha'] : '',
                aparelho: typeof x['aparelho'] === 'string' ? x['aparelho'] : '',
                uid: typeof x['uid'] === 'string' ? x['uid'] : '',
              };
            }),
          ),
        (e) => this.falhou(e),
      ),
    );
  }

  enviarSinal(mesaId: string, sinal: Omit<Sinal, 'quando'>): Promise<void> {
    return this.gravar(({ fs, db }) =>
      fs.addDoc(fs.collection(db, 'mesas', mesaId, 'sinais'), {
        ...sinal,
        dados: JSON.stringify(sinal.dados),
        quando: Date.now(),
      }),
    );
  }

  /** Entrega cada sinal endereçado a `para` uma vez, na ordem em que foram enviados, e o apaga do banco. */
  observarSinais(mesaId: string, para: string, aoReceber: (sinal: Sinal) => void): Cancelar {
    return this.ouvir(({ fs, db }) =>
      fs.onSnapshot(
        fs.query(fs.collection(db, 'mesas', mesaId, 'sinais'), fs.where('para', '==', para)),
        (snap) => {
          const novos = snap
            .docChanges()
            .filter((m) => m.type === 'added')
            .map((m) => ({ ref: m.doc.ref, x: m.doc.data() }))
            .sort((a, b) => a.x['quando'] - b.x['quando']);
          for (const { ref, x } of novos) {
            fs.deleteDoc(ref).catch(() => {});
            try {
              aoReceber({
                de: x['de'],
                para: x['para'],
                tipo: x['tipo'],
                dados: JSON.parse(x['dados']),
                quando: x['quando'],
              });
            } catch {
              // Sinal estragado: a conexão tenta de novo sozinha.
            }
          }
        },
        (e) => this.falhou(e),
      ),
    );
  }
}
