import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'logros',
    loadComponent: () => import('./logros/logros.page').then((m) => m.LogrosPage),
  },
  {
    path: 'opciones',
    loadComponent: () => import('./opciones/opciones.page').then((m) => m.OpcionesPage),
  },
  {
    path: 'elegir-personaje',
    loadComponent: () =>
      import('./elegir-personaje/elegir-personaje.page').then((m) => m.ElegirPersonajePage),
  },
  {
    path: 'elsuper-mapa',
    loadComponent: () =>
      import('./elsuper-mapa/elsuper-mapa.page').then((m) => m.ElsuperMapaPage),
  },
  {
    path: 'batalla',
    loadComponent: () => import('./batalla/batalla.page').then((m) => m.BatallaPage),
  },
  {
    path: 'cofre',
    loadComponent: () => import('./cofre/cofre.page').then((m) => m.CofrePage),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
