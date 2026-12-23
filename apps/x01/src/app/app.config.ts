import { provideAppInitializer } from '@angular/core';
import type { ApplicationConfig } from '@angular/core';
import { inject } from '@angular/core';
import { HttpClient, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  CompanyInformationService,
  EnvironmentService,
} from '@wsv2/app-config';
import type { ICompanyInformation, IEnvironment } from '@wsv2/app-config';
import {
  provideRouter,
  withEnabledBlockingInitialNavigation,
} from '@angular/router';
import { tap } from 'rxjs/operators';

import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { SeoProfileService } from './core/seo-profile.service';
import { ssrUrlInterceptor } from './core/ssr-url.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    // withFetch: XHR в Node нет, SSR и извлечение маршрутов работают только через fetch
    provideHttpClient(withFetch(), withInterceptors([ssrUrlInterceptor])),
    provideAppInitializer(() => inject(SeoProfileService).ensureLoaded()),
    provideAppInitializer(() => {
      const environmentService = inject(EnvironmentService);
      const http = inject(HttpClient);

      let url = 'assets/app_environments/app_environments.prod.json';

      if (environment.production === 1) {
        url = 'assets/app_environments/app_environments.local_vm.json';
      } else if (environment.production === 2) {
        url = 'assets/app_environments/app_environments.local.json';
      }

      return new Promise<void>((resolve) => {
        http
          .get<IEnvironment>(url)
          .pipe(
            tap((data) => {
              environmentService.clientId = data.clientId;
              environmentService.clientUri = data.clientUri;
              environmentService.description = data.description;
              environmentService.postavchikIds = data.postavchikIds;
              environmentService.serverAuthUri = data.serverAuthUri;
              environmentService.serverUri = data.serverUri;
              environmentService.shopUri = data.shopUri ?? environmentService.shopUri;
              environmentService.version = data.version;
              environmentService.vkId = data.vkId;
              resolve();
            }),
          )
          .subscribe({ error: () => resolve() });
      });
    }),
    provideAppInitializer(() => {
      const company = inject(CompanyInformationService);
      const http = inject(HttpClient);

      return new Promise<void>((resolve) => {
        http
          .get<ICompanyInformation>(
            'assets/company_information/company_information.json',
          )
          .pipe(
            tap((data) => {
              Object.assign(company, data);
              resolve();
            }),
          )
          .subscribe({ error: () => resolve() });
      });
    }),
    provideRouter(appRoutes, withEnabledBlockingInitialNavigation()),
  ],
};
