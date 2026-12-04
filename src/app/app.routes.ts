import { Routes } from '@angular/router';
import { InicioPagina } from './paginas/inicio/inicio';
import { exigirConta } from './servicos/exigir-conta';

// Só a página inicial vai no carregamento de abertura; as outras são baixadas quando abertas
// (o site abre mais rápido e fica dentro do limite de tamanho do angular.json). Com Firebase, todas menos `entrar`
// pedem a conta (`exigirConta`).
export const routes: Routes = [
  { path: '', component: InicioPagina, title: 'Dungeons & Fichas', canActivate: [exigirConta] },
  {
    path: 'jogador',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/lista/lista').then((m) => m.ListaPagina),
    title: 'Personagens | Dungeons & Fichas',
  },
  {
    path: 'livro',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/livro/livro').then((m) => m.LivroPagina),
    title: 'Livro de regras | Dungeons & Fichas',
  },
  {
    path: 'mestre',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/mestre/mesas').then((m) => m.MesasPagina),
    title: 'Mesas | Dungeons & Fichas',
  },
  // O painel do mestre de uma mesa (a primeira página ao criá-la) e as fichas de inimigo, só dele.
  {
    path: 'mesa/:id/painel',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/mestre/painel-mesa').then((m) => m.PainelMesaPagina),
    title: 'Painel da mesa | Dungeons & Fichas',
  },
  {
    path: 'mesa/:id/inimigo/:inimigo',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/mestre/inimigo').then((m) => m.InimigoPagina),
    title: 'Inimigo | Dungeons & Fichas',
  },
  // A mesma mesa para o mestre e para os jogadores (estes só veem).
  {
    path: 'mesa/:id',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/mestre/mesa').then((m) => m.MesaPagina),
    title: 'Mesa | Dungeons & Fichas',
  },
  {
    path: 'mestre/mesa/:id',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/mestre/mesa').then((m) => m.MesaPagina),
    title: 'Mesa | Dungeons & Fichas',
  },
  // `?voltar=<caminho>`: para onde ir depois de entrar; `?modo=criar` abre em "Criar conta".
  {
    path: 'entrar',
    loadComponent: () => import('./paginas/conta/entrar').then((m) => m.EntrarPagina),
    title: 'Entrar | Dungeons & Fichas',
  },
  {
    path: 'conta',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/conta/conta').then((m) => m.ContaPagina),
    title: 'Sua conta | Dungeons & Fichas',
  },
  // Convite do mestre: o jogador escolhe o personagem que entra na mesa.
  {
    path: 'convite/:id',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/convite/convite').then((m) => m.ConvitePagina),
    title: 'Convite | Dungeons & Fichas',
  },
  // `?mesa=<id>`: aberta pelo mestre (botão de volta à mesa e rolagens marcadas como do mestre).
  {
    path: 'ficha/:id',
    canActivate: [exigirConta],
    loadComponent: () => import('./paginas/ficha/ficha').then((m) => m.FichaPagina),
    title: 'Ficha',
  },
  { path: '**', redirectTo: '' },
];
