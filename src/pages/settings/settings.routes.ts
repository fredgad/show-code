import { Routes } from '@angular/router';
import { SETTINGS_SECTIONS } from './settings.text';

export const settingsRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./components/settings.component').then(module => module.SettingsComponent)
  },
  {
    path: SETTINGS_SECTIONS.profile.path,
    loadComponent: () => import('@widgets/account-settings').then(module => module.AccountSettingsComponent)
  },
  {
    path: SETTINGS_SECTIONS.recording.path,
    loadComponent: () => import('./components/recording-settings.component').then(module => module.RecordingSettingsComponent)
  },
  {
    path: SETTINGS_SECTIONS.permissions.path,
    loadComponent: () => import('./components/permissions-settings.component').then(module => module.PermissionsSettingsComponent)
  },
  {
    path: SETTINGS_SECTIONS.emergency.path,
    loadComponent: () => import('./components/emergency-settings.component').then(module => module.EmergencySettingsComponent)
  }
];
