import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';

import { AppComponent } from './app/app.component';
import { serverConfig } from './app/app.config.server';

/**
 * Точка входа SSR. Контекст передаётся платформой (`platformServer`) при рендере
 * и при извлечении маршрутов на этапе сборки — без него Angular создаёт
 * браузерную платформу и падает с `No platform exists`.
 */
export default function bootstrap(context?: BootstrapContext): Promise<unknown> {
  return bootstrapApplication(AppComponent, serverConfig, context);
}
