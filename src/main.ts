import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { warmOpeningFilm } from './pages/landing/landing-films';

warmOpeningFilm();
bootstrapApplication(AppComponent, appConfig).catch(err => console.error(err));
