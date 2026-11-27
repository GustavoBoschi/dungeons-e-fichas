import { Routes } from '@angular/router';
import { InicioPagina } from './paginas/inicio/inicio';

// Só a página inicial vai no carregamento de abertura; as outras são baixadas quando abertas
// (o site abre mais rápido e fica dentro do limite de tamanho do angular.json).
export const routes: Routes = [
  { path: '', component: InicioPagina, title: 'Ficha Dinâmica de D&D' },
  {
    path: 'jogador',
    loadComponent: () => import('./paginas/lista/lista').then((m) => m.ListaPagina),
    title: 'Personagens | Ficha Dinâmica de D&D',
  },
  {
    path: 'livro',
    loadComponent: () => import('./paginas/livro/livro').then((m) => m.LivroPagina),
    title: 'Livro de regras | Ficha Dinâmica de D&D',
  },
  {
    path: 'mestre',
    loadComponent: () => import('./paginas/mestre/mesas').then((m) => m.MesasPagina),
    title: 'Mesas | Ficha Dinâmica de D&D',
  },
  {
    path: 'mestre/mesa/:id',
    loadComponent: () => import('./paginas/mestre/mesa').then((m) => m.MesaPagina),
    title: 'Mesa | Ficha Dinâmica de D&D',
  },
  // `?mesa=<id>`: aberta pelo mestre (botão de volta à mesa e rolagens marcadas como do mestre).
  {
    path: 'ficha/:id',
    loadComponent: () => import('./paginas/ficha/ficha').then((m) => m.FichaPagina),
    title: 'Ficha',
  },
  { path: '**', redirectTo: '' },
];
