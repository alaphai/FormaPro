import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Connexion · FormaPro',
    loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/shell.component').then(m => m.ShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Tableau de bord · FormaPro',
        loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        title: 'Utilisateurs · FormaPro',
        loadComponent: () => import('./pages/users.component').then(m => m.UsersComponent)
      },
      {
        path: 'profile',
        title: 'Mon compte · FormaPro',
        loadComponent: () => import('./pages/profile.component').then(m => m.ProfileComponent)
      },
      {
        path: ':module',
        loadComponent: () => import('./pages/module.component').then(m => m.ModuleComponent)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
