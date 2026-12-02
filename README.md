# Dungeons & Fichas

**Fichas Dinâmicas para DnD.** Site de fichas de personagem de D&D 5e, no estilo das fichas online: a tela inteira é a ficha, com cabeçalho do personagem,
faixa de atributos, perícias e seções em abas (Combate, Habilidades, Magias, Inventário, Personagem).

As páginas "de casa" (Início, Personagens, Mesas e Sua conta) têm uma **lateral** fixa (no celular, abas embaixo) com as mesas
da pessoa, marcando em cada uma se ela é **mestre** ou **jogador**, os livros, a conta e o tema. Ela recolhe para só os ícones
(a escolha fica guardada), e o menu de temas abre por cima da página. O **Início** saúda pelo nome, oferece
"continuar de onde parou" (a última ficha aberta) e mostra os personagens em cartões e as mesas com o papel. Com a mesa
online ligada (Firebase, veja abaixo), o mestre manda o **convite** da mesa (botão "Convidar jogadores"): o jogador abre o
link, escolhe qual personagem entra (ou cria um novo) e a ficha entra na mesa, saindo da mesa em que estava. O botão copia o
link (se o navegador não deixar, o link aparece para copiar à mão). Dali o mestre vê a vida, a CA e a
percepção passiva de todos ao vivo, abre qualquer ficha para ajustar junto com o jogador e acompanha as mensagens da mesa (rolagens,
magias, descansos e dano de todos os personagens, com as rolagens feitas pelo mestre marcadas).

A mesa tem dois jeitos de ver (a escolha fica guardada): **Palco**, o padrão, em que o mestre e cada jogador são lugares do
mesmo tamanho na grade, com a câmera em cima (a do jogador vem pela ficha por onde ele entrou na chamada; sem ela, a inicial e
"fora da chamada") e, embaixo, a ficha resumida (vida, CA, percepção) ou, no lugar do mestre, os controles da chamada em símbolos
(entrar com a câmera, só assistir, ligar e desligar a câmera, desencaixar numa janela só com as câmeras, sair); e **Escudo**, com
cartões grandes (vida em destaque, CA, percepção, CD de magia, concentração) e as câmeras numa faixa fina. A mesa só abre a
ficha ou a tira da mesa (com confirmação): mudar a ficha é na própria ficha. As mensagens da mesa ficam à direita, iguais.

**Livro de regras** em PDF: botão na página inicial e **Livro** na barra da ficha e da mesa, com o atalho **5e.tools** ao lado (abre numa aba nova, com a busca, o
índice e o zoom do leitor de PDF do navegador). O livro tem direitos autorais, então **não vai junto com o site publicado**: cada
pessoa escolhe o próprio PDF uma vez e ele fica guardado só no navegador dela. Na sua máquina, um PDF em
`public/livros/livro-do-jogador.pdf` (fora do git, pelo `.gitignore`) abre direto, sem escolher nada.

**Câmeras** (só imagem, sem som): na mesa, o mestre liga a câmera ou só assiste; o jogador entra pelo botão **Câmeras** da
própria ficha, que aparece assim que o mestre põe a ficha na mesa. A chamada continua ao trocar entre a mesa e as fichas.

- **Calcula sozinha:** modificadores, bônus de proficiência (pelo nível), testes de resistência, perícias (proficiente ou
  especialista), Sabedoria passiva, iniciativa, bônus de ataque e dano, CD e ataque de magia.
- **O resto é escrito pelo jogador:** habilidades, magias, CA, PV, equipamento. Conteúdo de fora do livro básico (5etools,
  outros livros, homebrew) entra pelo botão **Ajustes**, que mostra um campo de bônus ao lado de cada valor calculado.
- **Clique para rolar** (com o painel Rolagens aberto e as rolagens ativadas nele, onde cada um escolhe a sua cor no chat, que fica travada enquanto as rolagens estão ativas;
  sem isso nada rola, e o botão que falta pisca; o d20 de cada rolagem sai na cor de quem rolou, e só o mestre limpa o chat;
  as chavinhas Vantagem e Desvantagem, no canto da fileira da vida, valem para a próxima rolagem de d20): atributo, teste de resistência, perícia, iniciativa, teste contra a morte, acerto do ataque e ataque de magia.
  Os dados de dano são escolhidos, sem digitar: um ou mais grupos (quantidade e dado, de d4 a d20) e um bônus fixo. O tipo de dano também é escolhido numa lista,
  com um símbolo para cada tipo. O bônus do dano aparece colorido logo depois dos dados, e o dano tem o próprio botão, com o desenho do dado principal (o primeiro grupo); se o último acerto daquela arma foi 20 natural, o próximo dano
  sai crítico (dados dobrados). Shift+clique rola com vantagem, Ctrl+clique com desvantagem. O painel Rolagens também aceita
  expressões como `2d6+1d4-1` e registra dano, cura, magias conjuradas e descansos.
- **Arrumar arrastando:** as cartas de habilidades, os ícones de magias (dentro de cada nível) e os cartões do "Seu turno"
  mudam de ordem arrastando (no celular, segurar um instante antes de arrastar). A ordem fica salva na ficha.
- **Habilidades** em cartas com selo: cada carta tem um ícone num selo redondo no alto, a origem escrita (raça, classe,
  talento, outra), o nome, a descrição breve e, no rodapé, os usos em losangos (clique gasta ou recupera) e o descanso que os
  recupera. O ícone e a cor são escolhidos no editor (96 ícones; sem escolha, valem os da origem) e aparecem iguais no cartão
  da habilidade em "Seu turno". Criar ou editar uma habilidade (ou uma magia) abre uma janela larga: à esquerda a aparência,
  com a cor e os ícones (busca pelo nome e categorias), e à direita o formulário em blocos. O clique na carta abre a descrição completa, com editor (negrito, itálico, sublinhado, tachado, cores e "cor original", título, destaque, listas; os botões acendem
  onde está o cursor, e o texto no editor é igual ao da leitura).
  Os usos podem ser um número escrito ou uma regra que acompanha a ficha: bônus de proficiência, nível, metade do nível ou o
  modificador de um atributo (mínimo 1).
  **"+ Nova habilidade"** pergunta antes: **Escolher habilidade existente** abre o catálogo do SRD 5.1 (248 recursos de
  classe e de subclasse, traços de raça, talento e antecedente, com usos e descanso já preenchidos),
  numa janela quase do tamanho da tela, como uma mesa de cartas: cada habilidade é uma carta na cor da classe ou raça, e a
  escolhida abre inteira à direita. Filtros: origem (raça, classe, talentos, antecedentes; com raça ou classe marcada,
  aparecem as raças ou classes, cada uma com a sua cor), subclasse, busca em português ou inglês e "Da ficha", que mostra só o
  que vale para a classe e a raça escritas no cabeçalho; abre com tudo à vista. A habilidade entra na ficha com a cor da classe ou raça.
  **Criar nova habilidade** abre o editor em branco.
- **Vida** com o número grande e, embaixo, um medidor que se enche da cor do estado (verde, âmbar, vermelho), com os PV
  temporários numa camada listrada amarela logo depois da vida, que o dano gasta primeiro (a escala cresce para caber os dois;
  o campo deles fica anotado de lado, junto do número, com um coraçãozinho amarelo e "temp"; com temporários,
  o número grande mostra a vida mais eles, em amarelo, e clicar nele edita a vida); botões de Dano e Cura (o dano sai primeiro dos temporários).
  **Descanso curto e longo** recuperam usos de habilidades, espaços de magia e PV.
- **Magias**, numa barra de feitiços no estilo do BG3:
  - No alto, uma linha de etiquetas: classe, habilidade de conjuração, CD, ataque de magia (clicar rola) e preparadas
    (por exemplo "8 / 9"; o limite é escrito em Configurar ou segue uma regra: nível + modificador, ou metade do nível +
    modificador).
  - Cada nível é uma fileira com o numeral, as gemas dos espaços e os ícones das magias: o desenho da escola, o símbolo da
    ação no canto (círculo, triângulo ou raio, tirado do tempo de conjuração) e o orbe de concentração. As não preparadas
    ficam apagadas; o botão direito prepara ou tira. O "+" de cada fileira adiciona uma magia daquele nível.
  - **Adicionar** (o "+ Magia" do topo ou o "+" de uma fileira) pergunta antes: **Escolher magia existente** abre as 319
    magias do SRD 5.1 (a parte do livro de regras de uso livre) numa janela quase do tamanho da tela, como uma mesa de
    cartas na cor da escola de cada magia, com o símbolo da ação no pé; a escolhida abre inteira à direita. Filtros: nível
    (com um nível marcado, aparecem as escolas que têm magia nele), classe e busca em português ou inglês; abre com tudo à
    vista. A magia entra com descrição, dano, teste e aumento por nível preenchidos;
    **Criar nova magia** abre o editor em branco. A cópia na ficha pode ser editada à vontade.
  - Clicar num ícone abre a carta da magia ao lado: o efeito (acerto, que rola, ou CD e atributo do teste), o dano ou a cura
    com o tipo (clicar rola, já com os dados a mais do espaço usado e o modificador, se a magia o soma), o alcance, os
    componentes, a duração e os botões de conjurar por nível. Um 20 natural no acerto deixa o dano da magia crítico.
  - O efeito tem campos próprios no editor: ataque, resistência ou cura, os dados, o tipo e os dados a mais por nível acima
    (nos truques, nos níveis 5, 11 e 17).
  - **Concentração:** conjurar uma magia de concentração mostra "Concentrando em …" no alto, com "encerrar"; conjurar outra
    troca a anterior, e o descanso longo encerra.
  - O ícone e a cor de cada magia (barra, carta e cartão do turno) se escolhem no editor, na mesma galeria das
    habilidades; sem escolha, valem o ícone e a
    cor da escola (Abjuração azul, Adivinhação dourado, Conjuração laranja, Encantamento rosa, Evocação vermelho, Ilusão
    roxo, Necromancia cinza, Transmutação verde; `regras/cores-padrao.ts`), no tom de cada tema.
  - Os cartões de magia do "Seu turno" usam o ícone da escola e mostram os mesmos números.
- **Temas**, em duas guias no botão Tema (cada um com uma terceira cor, `--destaque-3`, que dá outro tom aos catálogos):
  - _Padrões:_ Preto e vermelho (padrão), Claro (pergaminho com dourado, sem nenhum branco nem tom perto dele), Preto e
    branco e Baldur's Gate (quase preto marrom com ouro velho, como as fichas do BG3).
  - _Ancestralidade:_ Paladino Infernal (cinza prateado claro com vermelho e dourado), Prodígio Mágico (marrom escuro com dois
    azuis), Lagarto Curioso (preto levemente avermelhado com vermelho vivo e amarelo) e Inseto Oculto (bege escuro e
    apagado com roxo e verde).

  Em todos, cada atributo tem a sua cor (vermelho, verde, laranja, azul, violeta e rosa).

- **Abas lado a lado:** arraste uma aba para a direita (ou use o botão de dividir, no fim da barra de abas, que também
  junta de novo) para ver duas ao mesmo tempo, como Combate e Habilidades. Cada lado se ajusta à própria largura, e o arranjo fica guardado no
  navegador. Em tela estreita fica uma aba só.
- **Coluna lateral:** Sentidos passivos e Proficiências e idiomas abrem e fecham pelo título (fechados, os sentidos ainda
  mostram a percepção passiva).
- **Inventário em lista:** **"+ Item"** pergunta antes, como nas habilidades e magias: **Escolher item existente** abre o
  equipamento do SRD 5.1 (238 itens: armas, armaduras, equipamento de aventura, ferramentas, montarias e veículos) como
  mesa de cartas, com as categorias e a busca no alto e o item inteiro à direita (preço, peso, texto do livro); o item entra
  com o ícone, a categoria, o peso e os números na anotação (dano, CA), e **a arma também vira ataque em Combate** (na
  primeira linha de ataque vazia, com Destreza nas armas de acuidade e à distância, sem repetir um ataque de mesmo nome).
  **Criar novo item** abre a mesma janela de edição dos itens, em branco. Os itens ficam agrupados por categoria (armas, armaduras, consumíveis, equipamento de aventura, tesouros, outros), com o
  título fixo ao rolar e o peso de cada grupo; cada linha tem a quantidade com + e −, o peso e, nas armas e armaduras,
  "vestido" ou "guardado". Arrastar muda a ordem dentro da categoria, e clicar num item abre o nome, o peso, a categoria,
  o ícone e uma anotação. No alto ficam as moedas, com o total em ouro, e a carga contra a capacidade (Força × 7,5 kg; as
  moedas pesam meio quilo a cada 50). O texto livre de antes continua em Anotações.
- **Seu turno** (no alto da aba Combate): Ação, Ação bônus, Movimento, Reação e Livre, cada um com um ícone (círculo, triângulo,
  pegadas, raio, estrela) que se apaga quando o tipo é usado. Abrir um tipo mostra o que a ficha permite fazer com ele (ataques,
  magias preparadas pelo tempo de conjuração, habilidades que falam daquele tipo); as regras básicas (Disparada, Esquivar, Ataque
  de oportunidade...) ficam num título que abre e fecha, fechado por padrão, em cartões neutros com o ícone de cada
  regra. A cor do cartão de cada arma se escolhe nas opções do ataque (aba Combate). Escolher uma opção só marca o turno (não rola dados
  nem gasta nada) e clicar de novo desmarca. Habilidades e magias com texto têm "descrição" no canto do cartão, que abre a
  descrição completa sem marcar a opção. O movimento conta os metros (escritos ou de 1 em 1 m) contra o deslocamento (Disparada dobra).
  "Novo turno" libera tudo.
- **CA:** o escudo mostra o total. Em cima dele, a **armadura** (as do livro básico: leves somam a Destreza, médias até +2,
  pesadas nada; e o escudo, +2) e os **efeitos** (magias e outras coisas que somam). Sem armadura, a peça mostra só o desenho da couraça. Para
  builds sem armadura (Bárbaro, Monge...), a "Defesa sem armadura" no mesmo painel recebe a CA base.
- **Testes contra a morte:** corações para os sucessos e caveiras para os fracassos, que se enchem de verde e de vermelho.
- **Aba Personagem como dossiê:** à esquerda, fixo ao rolar, o retrato (a imagem do link ou a inicial do nome), o nome, a
  linha de raça e classe e os dados físicos, que se editam ali mesmo; ao lado, traços, ideais, ligações e defeitos à vista ao
  mesmo tempo, cada um com uma cor, depois a aparência e a história, os aliados (com o símbolo num emblema redondo) e as
  outras características.
- **Lista de personagens em cartões** no mesmo formato do retrato, quase quadrados (imagem ou inicial, nome, raça e classe e três caixinhas: nível,
  CA e PV, com um traço da vida que resta), com
  copiar link, exportar e excluir no pé de cada cartão.
- Cores-guia: cada atributo tem uma cor, no nome da caixa dele (baixa: modificador e valor lado a lado, resistência embaixo),
  no número da resistência quando ela é marcada e nas perícias dele.

### Identidade visual

- **Cores escolhidas** (cartões de ataque, habilidades, magias e a sua cor no chat de rolagens): o botão da cor abre um
  menu com 24 tons em ordem de matiz (`CORES_DAS_ROLAGENS`, componente `app-seletor-cor`), mais "padrão" onde faz sentido.
  O tom de cada um vem do tema (`--rt-*` e `--pal-*` em `_tema.scss`), mais vivo no escuro e mais fechado no claro, e o
  menu abre para cima quando não cabe embaixo.
- **Tipos:** Grenze Gotisch (nomes e títulos), Alegreya Sans (texto e números, sempre com algarismos alinhados) e Alegreya Sans SC
  (rótulos da ficha em versaletes, no lugar de maiúsculas espaçadas). Números romanos dos níveis de magia em serifada
  (`--fonte-numeral`), porque o gótico os deixa ilegíveis.
- **Cores:** oito temas em `_tema.scss`, todos com as mesmas variáveis (`--mesa`, `--papel`, `--destaque`...). Os de duas
  cores secundárias usam `--destaque` (botões, acerto, seleção) e `--destaque-2` (ornamentos: traço no alto da ficha, anel
  do retrato, escudo da CA, aba aberta); nos outros, `--destaque-2` é o próprio destaque. O claro é
  pergaminho: a superfície mais clara é `#e2dac8` e o fundo da página é `#cbc3b0`; nada na tela passa de ~232 de brilho
  (nem a caixa do checkbox, a lista do select, a barra de rolagem, o autocompletar, a seleção de texto ou as páginas do
  PDF, que o navegador pintaria de branco; `_base.scss` cuida disso). Texto sobre cor usa
  `--sobre-destaque`, nunca `#fff` fixo. Tema novo = um bloco `:root[data-tema=...]` ali, uma entrada em `TEMAS`
  (`tema.service.ts`, com a guia em `grupo`) e o id na lista do script de `index.html`.
- **Um só elemento marcante:** o dado do painel de rolagens (o total em cima de um d20 em faces, que gira ao chegar; respeita
  "reduzir movimento"). Os dados em 2D (d4 a d20) vêm do Overlay Dinâmico de Lives: `componentes/icone-dado.ts`, mesmas faces
  e viewBox; a cor é `currentColor` e as opacidades por face ficam em `_base.scss`. O resto da interface fica discreto.
- **Layout:** `_ficha.scss` usa container queries (a largura da própria ficha), porque o painel de rolagens aberto ao lado tira
  espaço dela: três colunas, depois duas (perícias | abas) e por fim uma.

Sem o Firebase configurado (só no computador de quem desenvolve), não há contas: as fichas e as rolagens ficam **no navegador**
(localStorage), e Exportar/Importar leva uma ficha para outro computador. A visão do mestre só funciona com a mesa online.

## Mesa online (Firebase)

Uma vez, por quem cuida do site (o plano gratuito Spark basta para uma mesa):

1. Em <https://console.firebase.google.com>, crie um projeto (o Google Analytics pode ficar desligado).
2. **Build → Firestore Database → Criar banco de dados**, no modo de produção, na região mais próxima (ex.: `southamerica-east1`).
3. Na aba **Regras** do Firestore, apague o que houver, cole o conteúdo de [`firestore.rules`](firestore.rules) e clique em **Publicar**.
4. **Criação → Authentication → Vamos começar.** Na aba **Método de login**, ligue **E-mail/senha** e **Google** (o Google pede
   um e-mail de suporte: o seu). Em **Configurações → Domínios autorizados**, adicione o domínio do site
   (`gustavoboschi.github.io`); `localhost` já vem na lista.
5. Em **Configurações do projeto → Seus apps**, adicione um app **Web** (`</>`). Copie o objeto `firebaseConfig` que aparece e cole
   em [`src/app/firebase.config.ts`](src/app/firebase.config.ts), no lugar do `null`.
6. `npm start` para testar; `git push` para publicar.

Como funciona:

- **Conta obrigatória.** Com o Firebase configurado, toda página pede a conta (`exigirConta`, nas rotas): quem não entrou
  vai para a tela de entrar (e-mail e senha, "Esqueci a senha" ou Google) e volta para a página que pediu. "Sua conta", pelo
  nome na barra, troca o nome e a senha (quem entra com o Google pode criar uma senha), sai e exclui a conta. As fichas e as mesas levam `dono` no banco e abrem em
  qualquer computador em que a pessoa entrar, ao vivo; as fichas que já estavam no navegador antes das contas passam para a
  conta na primeira vez, e ao sair a cópia da conta sai do navegador. Excluir a conta apaga da nuvem as fichas e as mesas
  dela. A junção das fichas do navegador com as da nuvem está em `regras/juntar-fichas.ts` (testada).
- **O link é a chave entre contas.** As regras pedem conta para tudo; os ids são aleatórios e ninguém lista as fichas ou
  as mesas dos outros (só o dono lista as dele). Quem tem conta e o link de uma ficha pode ler e editar aquela ficha (é
  assim que o mestre a acompanha), então o link deve ir só para o mestre. Toda ficha e mesa nasce com o dono (quem a criou), que
  nunca muda; excluir, só o dono.
- **Ao vivo.** A ficha aberta escuta o banco: o que o mestre mudar aparece na tela do jogador, e vice-versa. Se os dois mudam a
  ficha no mesmo instante, as mudanças se juntam campo a campo; no mesmo campo, vence quem gravou por último.
- **Rolagens por ficha.** Cada ficha tem o próprio histórico na nuvem. O painel da ficha mostra o dela; a mesa junta o de todas.
  "Limpar" no painel só esconde as rolagens naquele navegador (a mesa do mestre continua vendo).
- **Sem internet** a ficha continua abrindo pelo cache do Firestore, e as mudanças sobem quando a conexão voltar.
- O SDK do Firebase só é baixado quando a mesa online está ligada: sem configuração, o site continua do mesmo tamanho.
- Fichas criadas antes de ligar o Firebase sobem sozinhas na primeira vez que são abertas (ou ao clicar em "Copiar link").

### Testar contas e regras sem um projeto

Com os emuladores do Firebase (precisam do Java 11 ou mais novo): `npx firebase-tools emulators:start --only auth,firestore
--project demo-fichas` na pasta do projeto (o `firebase.json` aponta as regras). Com `npm start` rodando, abra
`http://localhost:4200/?emulador=1#/entrar`: o site passa a usar os emuladores (Firestore na porta 8080,
Authentication na 9099), mesmo sem `firebase.config.ts`, e lembra disso neste navegador. Fora de `localhost` isso não faz
nada. Para voltar ao normal, abra com `?emulador=0`.

### Câmeras

Feitas do zero com WebRTC, sem serviço de vídeo: cada par de pessoas tem uma conexão direta entre os navegadores, e o vídeo nunca
passa pelo Firebase (ele só ajuda os navegadores a se acharem, em `mesas/{id}/camera` e `mesas/{id}/sinais`).

- Só imagem (640×480), sem áudio: a voz fica no programa que a mesa já usa.
- Na ficha, quando o mestre a pôs numa mesa: o botão **Câmeras** abre o painel pequeno, que pode ir para as **abas** da ficha
  (a aba **Câmeras** fica ao lado de Combate, Magias... e se arrasta para o outro lado da tela dividida, como as outras).
- Na ficha e na mesa: entrar com a câmera ou só assistindo, e
  ligar ou desligar a própria câmera a qualquer hora (quem entrou só assistindo volta à chamada já com a câmera, em poucos
  segundos). Dois jeitos de ver: **grade** (todos iguais, com as colunas contadas para caber) e **destaque** (clicar numa
  câmera a deixa grande, com as outras numa faixa). Na ficha, o painel flutuante pode ser **ampliado**.
- **Desencaixar**: as câmeras vão para uma janela comum do navegador (dá para redimensionar, maximizar e levar a outro
  monitor), só com elas, numa grade que divide a janela toda (grade ou destaque, e "Trazer de volta"; fechar a janela também
  traz). Se o navegador bloquear a janela, cai na janelinha por cima de tudo (Chrome e Edge) ou no picture-in-picture do vídeo.
- Cada presença na chamada leva o id da aba (`aparelho`, no armazenamento da aba): quem entra de novo (ligou a câmera
  depois, recarregou a página) não aparece repetido, porque vale só a presença mais nova de cada aba e a própria aba apaga as
  velhas.
- Malha: cada câmera vai uma vez para cada participante; vai bem até umas 6 pessoas.
- Precisa de https (o GitHub Pages já é) ou de localhost.
- A maioria das redes conecta só com o STUN gratuito do Google. Se alguém nunca sair de "conectando…" (alguns 4G e redes de
  empresa), cadastre um servidor TURN gratuito em [`src/app/camera.config.ts`](src/app/camera.config.ts).

## Comandos

```bash
npm install      # uma vez
npm start        # http://localhost:4200
npm test         # testes das regras (Vitest)
npm run build    # gera dist/dungeons-e-fichas/browser
```

Precisa do Node 20.19 ou mais novo.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (público, para o Pages gratuito) e envie o projeto.
2. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada `git push` na branch `main` roda `.github/workflows/publicar.yml`, que testa, gera o site e publica em
   `https://<usuario>.github.io/<repositorio>/`.

O site usa base relativa (`<base href="./">`) e rotas com `#`, então funciona em qualquer nome de repositório sem configuração.

## Como o código está organizado

| Pasta                                   | O que tem                                                                                                                                                                                                                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/regras/`                       | Lógica pura e testada: atributos e perícias (`atributos.ts`), cálculos (`calculos.ts`), dados (`dados.ts`).                                                                                                                                                                                                              |
| `src/app/modelos/personagem.ts`         | O formato da ficha, a ficha vazia e `normalizarPersonagem`, que completa dados antigos ou importados.                                                                                                                                                                                                                    |
| `src/app/regras/links.ts`, `mesclar.ts` | Links de ficha e de mesa; a mescla campo a campo das edições simultâneas.                                                                                                                                                                                                                                                |
| `src/app/servicos/`                     | `FichasService` (onde as fichas ficam guardadas), `RolagensService`, `MesasService`, `NuvemService` (o único que fala com o Firebase), `ContaService` (entrar, criar conta, sair), `ChamadaService` (as câmeras, WebRTC), `TemaService` e `EstadoFicha` (a ficha aberta, o salvamento automático e a sincronia ao vivo). |
| `src/app/paginas/`                      | `inicio` (mestre ou jogador), `lista` (personagens do jogador), `mestre/` (mesas e a mesa aberta) e a ficha: `cabecalho`, `atributos`, `pericias`, `sentidos`, as abas (`aba-*`, `painel-habilidades`) e o painel de rolagens.                                                                                           |
| `src/app/componentes/`                  | Barra do site, seletor de tema, modal, editor de texto rico, o item de rolagem (usado no painel e na mesa) e as câmeras.                                                                                                                                                                                                 |
| `src/styles/`                           | Todo o visual. As cores ficam só em `_tema.scss`, como variáveis; cada tema troca os valores.                                                                                                                                                                                                                            |

Regras para quem for mexer:

- Campo novo na ficha: acrescente em `Personagem` **e** em `personagemVazio()`. O `normalizarPersonagem` usa a ficha vazia como
  molde, então fichas antigas ganham o campo novo sozinhas.
- Cálculo novo: em `regras/calculos.ts`, com teste em `calculos.spec.ts`.
- O Firestore fica só no `NuvemService`, usado por `FichasService`, `RolagensService` e `MesasService`; as páginas não sabem onde os
  dados ficam. Formato no banco e regras: comentário do `NuvemService` e `firestore.rules` (mudou um, mude o outro).
- Rotas: `/` início, `/jogador`, `/mestre`, `/mestre/mesa/:id` e `/ficha/:id` (com `?mesa=<id>` quando aberta pelo mestre).
- Texto com formatação é HTML gravado pelo `EditorRico` e sempre exibido por `[innerHTML]` (o sanitizador do Angular limpa). As
  cores são marcas (`<font color="#c0392b">`) que o CSS troca pela cor do tema; cor nova = entrada em `CORES_DO_TEXTO` e no mapa
  de `_componentes.scss`.
- Modais (`app-modal`) vão para o fim do `<body>` para não herdar o zoom da ficha, e por isso agendam o salvamento sozinhos.
- Formato da ficha mudou? Suba `versao` e converta o antigo em `normalizarPersonagem` (veja `migrarDaVersao1`), com teste.
- O Angular 22 usa OnPush por padrão. Os componentes da ficha usam `ChangeDetectionStrategy.Eager` porque os campos alteram o objeto do
  personagem direto.

## Créditos

- Símbolos dos tipos de dano: [game-icons.net](https://game-icons.net) (Lorc, Delapouite e outros), licença
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Os desenhos usados estão em `src/app/componentes/icones-dano.ts`
  (e os das escolas de magia em `icones-magias.ts`, os de habilidades em `icones-habilidades.ts` e os de itens em
  `icones-itens.ts`).
- Dados em 2D (d4 a d20): portados do Overlay Dinâmico de Lives.
- Arrastar para reordenar: [Angular CDK](https://material.angular.dev/cdk/drag-drop) (MIT).
- Catálogos de magias, habilidades e equipamento (`src/app/regras/catalogo-*-dados.ts`): o texto vem do
  [System Reference Document 5.1](https://dnd.wizards.com/resources/systems-reference-document) da Wizards of the Coast LLC,
  licenciado sob a [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/legalcode), traduzido
  para o português e com as medidas em metros; os dados de partida vieram do projeto
  [5e-database](https://github.com/5e-bits/5e-database) (MIT). O crédito também aparece no rodapé da página inicial. O
  resto do Livro do Jogador não é de uso livre e não entra no catálogo. Os nomes seguem a edição em português quando
  conhecidos; alguns podem diferir do livro.
