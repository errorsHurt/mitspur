import { isDevMode } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { APP_ROUTES } from './app.routes';
import { apiErrorInterceptor } from './app/core/api-error.interceptor';

bootstrapApplication(App, {
  providers: [
    provideRouter(APP_ROUTES),
    provideHttpClient(withInterceptors([apiErrorInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:10000',
    }),
  ],
}).catch(console.error);
