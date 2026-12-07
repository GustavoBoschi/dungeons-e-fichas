# Dungeons & Fichas

**Fichas dinâmicas para D&D 5e, com a mesa inteira junta: fichas que calculam sozinhas, dados que rolam com um clique, o
chat da mesa ao vivo e as câmeras de todo mundo, num site só.**

**[Abrir o Dungeons & Fichas](https://gustavoboschi.github.io/dungeons-e-fichas/)**

Para jogar, não precisa instalar nem configurar nada: é só entrar no site, criar uma conta (e-mail e senha ou Google) e
começar. Quem mestra cria a mesa e manda o convite; quem joga abre o link e escolhe o personagem.

![A ficha da Elara Vane, com o chat de rolagens da mesa ao lado](docs/prints/ficha.png)

## A ficha

A tela inteira é a ficha: o cabeçalho do personagem, os atributos, as perícias e as seções em abas (Combate, Habilidades,
Magias, Inventário, Personagem). A lateral do site fica recolhida na ficha, só com os ícones, para a folha ser o foco.

- **Calcula sozinha:** modificadores, bônus de proficiência pelo nível, testes de resistência, perícias (proficiente ou
  especialista), sentidos passivos, iniciativa, acerto e dano dos ataques, CD e ataque de magia. O que vem de fora do livro
  básico (itens, talentos, homebrew) entra pelo botão **Ajustes**, que põe um campo de bônus ao lado de cada valor.
- **Clique para rolar:** atributo, resistência, perícia, iniciativa, teste contra a morte, acerto e dano. Shift+clique rola
  com vantagem e Ctrl+clique com desvantagem. Um 20 natural no acerto deixa o próximo dano daquela arma crítico, com os dados
  dobrados.
- **Vida** com o medidor na cor do estado, os pontos temporários numa camada listrada que o dano gasta primeiro, e os botões
  de Dano e Cura. Descanso curto e longo recuperam usos, espaços de magia e vida.
- **CA** montada pela armadura vestida, pelo escudo e pelos efeitos, com espaço para Defesa sem Armadura.
- **Seu turno:** Ação, Ação bônus, Movimento, Reação e Livre se apagam conforme são usados, e cada um mostra o que a ficha
  permite fazer com ele: ataques, magias preparadas pelo tempo de conjuração e habilidades.
- **Habilidades em cartas**, com ícone, origem e usos em losangos que se gastam e voltam no descanso certo.
- **Inventário em lista**, agrupado por categoria, com peso, moedas e carga contra a capacidade. Uma arma tirada do catálogo
  já entra como ataque em Combate.
- **Abas lado a lado:** arraste uma aba para a direita para ver duas ao mesmo tempo, como Combate e Magias.
- **Aba Personagem** como dossiê: retrato, dados físicos, traços, ideais, ligações, defeitos, aparência e história.

### Retrato e itens entre jogadores

<table>
  <tr>
    <td width="50%"><img src="docs/prints/recorte.png" alt="O recorte do retrato: a imagem num quadro, o círculo do que aparece e as prévias"></td>
    <td width="50%"><img src="docs/prints/entregar.png" alt="Entregando duas poções de cura para o Thorin Brasa"></td>
  </tr>
</table>

- **Retrato enviado do computador:** escolha, arraste ou cole (Ctrl+V) uma imagem de até 10 MB, ajuste o recorte (arrastar e
  aproximar, com as prévias do círculo e do cartão) e pronto. O site reduz para 512×512 e guarda junto com a ficha, então o
  retrato aparece em todo lugar: no cabeçalho, nos cartões, na mesa. Nenhuma imagem do site é por link: o símbolo dos
  aliados, a capa da mesa e a imagem dos inimigos também são enviados e recortados do mesmo jeito.
- **Entregar itens:** na mesma mesa, os três pontinhos no fim de cada item do inventário levam a **Entregar para…**: o item
  (ou parte dele, como 2 de 3 poções) vai para o inventário de outro personagem. Quem recebe ganha o item ao abrir a ficha,
  com um aviso de quem mandou.

### Magias

![A barra de magias da Elara: truques e níveis com as gemas dos espaços e a concentração em Teia](docs/prints/magias.png)

Uma barra de feitiços inspirada em Baldur's Gate 3: cada nível é uma fileira com as gemas dos espaços e os ícones das magias
(a escola, o tipo de ação no canto e o orbe de concentração). Clicar numa magia abre a carta dela com o efeito, o dano que
já soma os dados do espaço usado e os botões de conjurar por nível. Conjurar uma magia de concentração mostra "Concentrando
em…" no alto, até encerrar ou trocar por outra.

### Catálogos do livro

![O catálogo de magias do SRD como uma mesa de cartas, na cor de cada escola](docs/prints/catalogo.png)

As 319 magias, os 248 recursos de classe, raça, talento e antecedente, os 238 itens e os 334 monstros do SRD 5.1 (a parte do
livro de regras de uso livre) estão no site, traduzidos e com as medidas em metros. Cada um vira uma carta: dá para filtrar por nível, escola,
classe ou origem, buscar em português ou inglês e mandar para a ficha com tudo preenchido.

![Buscando "Kobold": o cartão que leva ao 5e.tools e cria a habilidade na ficha](docs/prints/cartao-5etools.png)

O que não está no livro livre ganha um cartão próprio no fim da busca: **Abrir no 5e.tools** leva direto à página daquele
nome lá (a raça, a classe, a magia, o talento), numa aba nova; se a primeira página não for a certa, **Outros
resultados** abre a busca. **Criar na minha ficha** abre o editor já com o nome, para você anotar com as suas palavras.

## O chat da mesa

<table>
  <tr>
    <td width="42%"><img src="docs/prints/chat.png" alt="O chat de rolagens: Thorin acerta um crítico e Elara tira um 1 com desvantagem"></td>
    <td>

Com a ficha numa mesa, o painel **Rolagens** é o chat da mesa inteira, igual em todas as fichas e na tela do mestre.

- Cada personagem tem a sua cor, escolhida ao ativar as rolagens. As rolagens seguidas de alguém ficam juntas, debaixo do
  nome dele, como numa conversa.
- O total vem num dado sólido, na cor de quem rolou e desenhado como o dado rolado: 2d6 num d6, 1d8 num d8. O d20 fica
  dourado no 20 natural e vermelho no 1. O dano vem num selo com o símbolo do tipo (cortante, fogo...).
- Vantagem aparece em verde e desvantagem em vermelho, com o dado descartado riscado.
- O campo de baixo manda **mensagens de texto** ou rola qualquer expressão, como `2d6+1d4-1`.
- **Iniciativa** no alto do chat, à vista de todos: uma faixa com a ordem do combate que abre para editar. Rolar a
  iniciativa pela ficha já preenche a linha do personagem; cada um corrige só a sua. O mestre põe os inimigos (da lista
  dele ou só pelo nome), rola o d20 deles e limpa tudo para o próximo combate.
- O jogador filtra entre **Tudo** e **Minhas**. O mestre vê sempre tudo e, nas mensagens da mesa, escolhe de quem ver
  por botões com a inicial e a cor de cada personagem (clicar de novo volta a todos).

</td>
  </tr>
</table>

### Dados 3D

![Os dados de 2d6+1d8+1d4+3 caindo na ficha, na cor do jogador, com o total no meio](docs/prints/dados-3d.png)

Com os **dados 3D** ligados, cada rolagem cai no meio da tela antes de ir para o chat: os dados certos (dois d20 com
vantagem, 2d6 e 1d8 no dano), na cor de quem rolou, quicando com física e com o barulho de dado na mesa. Quando param, o
total aparece e só então a rolagem entra no chat. Os dados caem no número que o site sorteou, então o que se vê é o que vai
para a mesa. Só quem rola vê a animação; os outros recebem a rolagem no chat. O botão do dado no alto do painel de rolagens
liga e desliga, e o do alto-falante abre o volume do som (de 0 a 100%, com mudo e uma batida de amostra ao soltar a
barra). As escolhas ficam no navegador de cada jogador (para quem pede menos movimento no sistema, começa desligado).

## A mesa do mestre

![As mesas em cartões, com a capa que o mestre escolheu](docs/prints/mesas.png)

As mesas ficam em cartões, cada um com a capa (uma imagem que o mestre envia e recorta, ou a inicial na cor da mesa), o seu
papel (mestre ou jogador) e os personagens que estão nela. O primeiro cartão cria uma mesa nova. Em **Convidar**, o link do
convite já vai para a área de transferência.

### O painel do mestre

![O painel da mesa: a faixa com a capa e Ir para a mesa, os encontros prontos ao lado do grupo e os inimigos embaixo](docs/prints/painel.png)

Ao criar uma mesa, o mestre cai no **painel** dela, a preparação da sessão. No alto, uma faixa com a capa (ou uma paisagem
desenhada, enquanto não houver capa), **Convidar jogadores** e **Ir para a mesa**, onde os jogadores estão. Embaixo, lado
a lado:

- **Encontros:** cada pasta de inimigos é um encontro, com os rostos dos inimigos, quantos são e o XP somado pelo desafio.
  **Começar este combate** põe os inimigos da pasta na iniciativa (d20 + Destreza de cada um) e abre a mesa já na vista
  Combate; se o encontro já está no combate, o botão vira **Voltar ao combate**. A pasta vazia oferece **Abrir o
  bestiário**, e **+ Novo encontro** cria outra pasta ali mesmo.
- **O grupo:** os personagens que entraram, ao vivo das fichas, com a classe e o nível, a vida, a CA e a percepção
  passiva. Um clique abre a ficha.

Mais abaixo fica a biblioteca dos **inimigos**, por pasta.

![O Novo inimigo na aba Do bestiário: as cartas dos monstros com o desafio no selo, a ficha do Goblin ao lado e, no rodapé, Adicionar 3 × Goblin](docs/prints/bestiario.png)

**Novo inimigo** tem dois caminhos, nas abas do alto:

- **Do bestiário:** os 334 monstros do SRD 5.1 em cartas, na cor do tipo de criatura, com o desafio no selo. Dá para
  filtrar pela faixa de desafio e pelo tipo e buscar em português ou inglês ("owlbear" acha o Urso-Coruja). A carta abre a
  ficha inteira ao lado, onde já dá para rolar os ataques, e o rodapé diz o que vai acontecer: **Adicionar 3 × Goblin** põe
  quantos iguais o encontro pedir, numerados ("Goblin", "Goblin 2", "Goblin 3"), com a vida cheia. O monstro que não está
  no livro livre leva ao 5e.tools (**Abrir no 5e.tools**, direto na página dele) ou a **Criar do zero** com o nome buscado.
- **Criar do zero:** só o nome; **Criar e escrever a ficha** abre o editor.

O rodapé também avisa em que pasta o inimigo vai entrar.

![Os inimigos do painel em pastas, com o Goblin 3 marcado e a barra de Mover para com as pastas](docs/prints/pastas.png)

Os inimigos ficam em **pastas** que o mestre cria (**Nova pasta**): uma por encontro, por lugar, os chefes à parte. Cada
pasta é uma lista que recolhe no título, com um **+** que cria o inimigo já dentro dela, o lápis para renomear (os
inimigos vão junto) e a lixeira para apagar (os inimigos ficam sem pasta, nenhum é apagado). Para mudar inimigos de pasta,
marque-os: a barra que aparece tem **Mover para** com cada pasta num botão, e também **Duplicar** e **Excluir** para os
marcados. Arrastar a linha até outra pasta também funciona.

![A ficha do Lich aberta para ver: a pasta no alto, Duplicar, Excluir e Editar, e o bloco grande que já rola](docs/prints/inimigo.png)

Um clique no nome abre a **ficha do inimigo para ver**: o bloco grande, com dano e cura, **Pôr na iniciativa** e os
ataques que rolam. O **Editar** abre o editor ao lado do bloco: imagem, CA, vida, atributos, desafio (com XP e proficiência
pela tabela do livro), sentidos, resistências e as ações em grupos (traços, ações, ações bônus, reações e lendárias), cada
uma com acerto e dano para rolar; **Ver a ficha** volta. A barra do alto troca a pasta (ou cria uma, em **Nova pasta…**),
e **Duplicar** faz o "Goblin 2" para o mesmo encontro. Tudo isso é só do mestre: as regras do banco não deixam os
jogadores lerem os inimigos. O inimigo em branco, recém-criado, já abre no editor.

![A mesa com a janela de inimigos do mestre aberta e a iniciativa no alto das mensagens](docs/prints/mesa-inimigos.png)

No alto da mesa, o mestre tem os botões em símbolos (Palco, Escudo e Combate, painel do mestre, inimigos e convidar, com o
nome ao passar o mouse). O de inimigos abre uma janela só do mestre, que ele arrasta e redimensiona por cima da mesa (nunca por cima
da barra lateral) enquanto vê os
jogadores: a lista com a vida de cada inimigo e, num clique, o bloco dele, com dano e cura, rolagens que só ele vê e
**Pôr na iniciativa**. A lista vem separada pelas pastas do painel, e cada pasta recolhe com um clique no nome. Vários
inimigos ficam abertos ao mesmo tempo (cada clique abre ou fecha um), o botão das setas abre ou fecha todos e o **+** abre o
bestiário sem sair da mesa.

![A mesa "A Cripta de Valdren" no modo Palco, com o mestre e os personagens lado a lado e as mensagens da mesa](docs/prints/mesa.png)

O mestre cria a mesa, clica em **Convidar jogadores** (o símbolo da pessoa com +) e manda o link. Quem recebe escolhe qual personagem entra (ou cria um na
hora). Dali em diante a mesa mostra todo mundo ao vivo:

- **Palco:** o mestre e cada personagem são lugares do mesmo tamanho, com a câmera em cima e, embaixo, vida, CA e percepção
  passiva.
- **Escudo:** cartões grandes com a vida em destaque, CA, percepção, CD de magia e quem está concentrando, e as câmeras numa
  faixa fina.
- **Combate** (só o mestre tem este botão): uma barra com a rodada, de quem é a vez e **Próximo turno** (que passa a
  vez e pula os inimigos derrotados); o **⋯** guarda **Encerrar o combate**, que limpa a iniciativa. Embaixo, a ordem da
  iniciativa numa lista de linhas iguais (nada pula quando a vez passa): a iniciativa, o retrato, o nome com as
  condições, a vida numa barra e a CA num escudinho; a linha da vez fica marcada e os derrotados, riscados. Embaixo da lista fica a
  ficha do inimigo da vez, ou de quem o mestre clicou na lista, arrumada para ler de relance. No alto, em destaque, a CA num escudo grande, a vida em número grande com a barra
  grossa (o número fica amarelo ou vermelho quando o inimigo está ferido) e o dano e a cura logo embaixo dela, e, ao
  lado, deslocamento e percepção passiva. Embaixo, as condições e as vulnerabilidades, resistências e imunidades em
  faixas coloridas; depois, as ações (ações, ações bônus, reações, lendárias e, por último, os traços), cada uma com o
  botão de rolar ao lado do nome, que rola o acerto e o dano juntos (no 20 natural, o dano dobra os dados); e, ao lado,
  os atributos com o modificador grande (um clique rola o teste), salvaguardas, perícias, sentidos, idiomas e o
  desafio. As três últimas rolagens ficam no alto da ficha, a mais nova em destaque, e o resultado também aparece no
  cartão da ação rolada. **Reduzir** deixa só os ataques, e a escolha fica guardada; o lápis abre o inimigo
  na janela dos inimigos para editar. O **×** de cada linha tira aquele inimigo.
  **Adicionar inimigos**, no fim da lista, abre o **elenco**: uma aba por pasta e cada inimigo dela como uma ficha de
  marcar. Um clique põe o inimigo no combate, rolando a iniciativa dele, e outro o tira; o botão direito (ou segurar o
  dedo) deixa digitar a iniciativa. **Pôr a pasta toda** e **Tirar a pasta toda** fazem o mesmo com a aba inteira, e
  **+ Novo inimigo** cria pelo bestiário já no combate. As câmeras ficam escondidas, e o botão de câmera no alto as
  mostra numa faixa (escondidas, a chamada continua). A vez fica só no navegador do mestre.
- As mensagens da mesa ficam à direita: rolagens, magias conjuradas, descansos e dano de todos. Como na ficha, puxar a
  borda esquerda delas muda a largura, e a escolha fica guardada.

Na mesa, a barra lateral do site já começa recolhida (só os ícones), como na ficha, para sobrar espaço para a mesa.

![A mesa no modo Escudo](docs/prints/escudo.png)

![A vista Combate do mestre: a lista da iniciativa com a CA de cada um num escudinho e, embaixo, a ficha do Lich com a CA no escudo, a vida em destaque e as resistências e imunidades em faixas](docs/prints/combate.png)

Os jogadores também abrem a mesa e veem o mesmo (Palco e Escudo), só para olhar. A ficha de outra pessoa abre **só para ver**: nada muda e
ninguém rola nela. Quem edita e rola é sempre quem é dono da ficha.

## Câmeras

O site tem chamada de vídeo própria, só com imagem (a voz fica no programa que a mesa já usa). Na mesa, cada câmera aparece
no lugar do personagem, em cima da vida e da CA dele.

![As câmeras numa janela à parte: Elara Vane, Mestre e Thorin Brasa em quadros 16:9](docs/prints/janela.png)

As câmeras vão para uma **janela à parte** do navegador, para levar a outro monitor, e ali ficam como numa call do Discord:
quadros 16:9 do mesmo tamanho, o maior que cabe, refeitos a cada vez que a janela muda de tamanho ou alguém entra e sai. Cada
quadro leva o nome do personagem no canto; quem desliga a câmera vira um círculo com a inicial. Os controles aparecem numa
barrinha embaixo quando o mouse passa pela janela.

![A ficha da Elara com as câmeras encaixadas na lateral, em cima do chat de rolagens](docs/prints/ficha-cameras.png)

Na ficha, o botão **Câmeras** abre uma janelinha por cima da folha, que se arrasta para qualquer lugar e muda de tamanho
pelas bordas. Ela também se **encaixa na lateral**, em cima das rolagens, como uma chamada com o chat embaixo, e se solta de
novo quando você quiser. O X fecha e sai da chamada.

## Temas

![A ficha do Thorin Brasa no tema Claro](docs/prints/ficha-claro.png)

Oito temas, em duas famílias:

- **Padrões:** Preto e vermelho, Claro (pergaminho com dourado, sem nenhum branco), Preto e branco e Baldur's Gate.
- **Ancestralidade:** Paladino Infernal, Prodígio Mágico, Lagarto Curioso e Inseto Oculto.

Em todos, cada atributo tem a sua cor, que se repete nas perícias e nas resistências dele.

## Início e celular

<table>
  <tr>
    <td width="68%"><img src="docs/prints/inicio.png" alt="O Início: continuar de onde parou, os personagens e as mesas"></td>
    <td><img src="docs/prints/celular.png" alt="A ficha do Thorin no celular"></td>
  </tr>
</table>

O Início oferece continuar de onde parou e mostra os personagens e as mesas, marcando em cada mesa se você é mestre ou
jogador. No celular a navegação vira abas embaixo, e as ações da ficha (mesa, link, câmeras, ajustes, rolagens) ficam numa
fileira logo acima.

**Livro de regras:** o botão Livro abre o PDF do Livro do Jogador numa aba nova. Como o livro tem direitos autorais, ele não vai
com o site: cada pessoa escolhe o próprio PDF uma vez, e ele fica guardado só no navegador dela.

## Como é feito

- **Angular 22**, com componentes standalone, signals e sem zone.js, e todo o visual em SCSS próprio, sem biblioteca de
  componentes. Tipos: Grenze Gotisch nos títulos e Alegreya Sans no texto.
- **Firebase**, carregado só quando a página precisa dele:
  - **Authentication** cuida das contas, por e-mail e senha ou pelo Google.
  - **Firestore** guarda as fichas, as mesas e o histórico de rolagens de cada ficha. A ficha aberta escuta o banco, então o
    que muda numa tela aparece nas outras na hora. Se duas pessoas mexem ao mesmo tempo, as mudanças se juntam campo a
    campo. O cache do Firestore deixa a ficha abrir mesmo sem internet, e o que mudou sobe quando a conexão volta.
  - As **regras de segurança** ([`firestore.rules`](firestore.rules)) garantem que só o dono edita, rola e exclui a ficha
    dele. Também garantem que ninguém lista as fichas ou as mesas dos outros, que na chamada ninguém se passa por outra
    conta e que itens só passam entre fichas da mesma mesa, com o nome verdadeiro de quem entregou. As fichas de inimigo só o
    mestre lê, e na iniciativa cada jogador escreve só a linha do próprio personagem.
- **Dados 3D** com [dice-box-threejs](https://github.com/3d-dice/dice-box-threejs) (three.js e cannon-es), baixado só na
  primeira rolagem, com a física ajustada para dado de resina (pesado, quica pouco, para logo). O resultado é sempre o
  sorteio do site; a biblioteca recebe o número e escolhe só como o dado cai. O som são gravações de dados de verdade
  (dado contra dado e dado na mesa de madeira), tocadas pelo Web Audio com o volume pela força de cada batida.
- **Câmeras com WebRTC**, feitas do zero: cada par de pessoas tem uma conexão direta entre os navegadores. O Firestore só ajuda
  os dois lados a se acharem; o vídeo nunca passa por ele.
- **Testes:** a lógica de regras (cálculos, dados, magias, grade das câmeras, chat) é pura e testada com Vitest.
- **Publicação:** cada `push` na `main` testa, gera o site e publica no GitHub Pages por GitHub Actions.

<details>
<summary><strong>Para quem quer mexer no código</strong></summary>

```bash
npm install      # uma vez
npm start        # http://localhost:4200
npm test         # testes (Vitest)
npm run build    # gera dist/dungeons-e-fichas/browser
```

Precisa do Node 20.19 ou mais novo.

| Pasta                           | O que tem                                                                                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/regras/`               | Lógica pura e testada: atributos, cálculos, dados, magias, catálogos do SRD, grade das câmeras, agrupamento do chat, janelas móveis.                                                             |
| `src/app/modelos/personagem.ts` | O formato da ficha, a ficha vazia e `normalizarPersonagem`, que completa dados antigos ou importados.                                                                                            |
| `src/app/servicos/`             | `FichasService`, `RolagensService`, `MesasService`, `NuvemService` (o único que fala com o Firebase), `ContaService`, `ChamadaService` (WebRTC), `TemaService` e `EstadoFicha` (a ficha aberta). |
| `src/app/paginas/`              | Início, personagens, mesas e a mesa aberta, convite, conta, livro e a ficha com as abas e o painel de rolagens.                                                                                  |
| `src/app/componentes/`          | A moldura do site (lateral), seletores, modal, editor de texto rico, o chat de rolagens, os ícones e as câmeras.                                                                                 |
| `src/styles/`                   | Todo o visual. As cores ficam só em `_tema.scss`, como variáveis; cada tema troca os valores.                                                                                                    |

- Campo novo na ficha: acrescente em `Personagem` **e** em `personagemVazio()`; o `normalizarPersonagem` completa as fichas
  antigas sozinho. Formato mudou? Suba `versao` e converta o antigo, com teste.
- Cálculo novo: em `regras/`, com teste ao lado.
- O Firestore fica só no `NuvemService`. Mudou o formato no banco, mude também `firestore.rules`.
- Texto com formatação é HTML gravado pelo `EditorRico` e sempre exibido por `[innerHTML]` (o sanitizador do Angular limpa).
- Os componentes da ficha usam `ChangeDetectionStrategy.Eager`, porque os campos alteram o objeto do personagem direto.

</details>

## Créditos

- Catálogos de magias, habilidades, equipamento e monstros: o texto vem do
  [System Reference Document 5.1](https://dnd.wizards.com/resources/systems-reference-document) da Wizards of the Coast LLC,
  licenciado sob a [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/legalcode), traduzido
  para o português e com as medidas em metros. Os dados de partida vieram do projeto
  [5e-database](https://github.com/5e-bits/5e-database) (MIT). O resto do Livro do Jogador não é de uso livre e não entra no
  site. Os nomes seguem a edição em português quando conhecidos; alguns podem diferir do livro.
- Símbolos dos tipos de dano, das escolas de magia, das habilidades e dos itens:
  [game-icons.net](https://game-icons.net) (Lorc, Delapouite e outros), licença
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Dados em 2D (d4 a d20): portados do Overlay Dinâmico de Lives.
- Dados 3D: [dice-box-threejs](https://github.com/3d-dice/dice-box-threejs) (MIT), com [three.js](https://threejs.org)
  (MIT) e [cannon-es](https://github.com/pmndrs/cannon-es) (MIT).
- Sons dos dados: as gravações que vêm com o dice-box-threejs (MIT), herdadas do
  [Major's 3D Dice](https://majorvictory.github.io/3DDiceRoller/).
- Arrastar para reordenar: [Angular CDK](https://material.angular.dev/cdk/drag-drop) (MIT).
