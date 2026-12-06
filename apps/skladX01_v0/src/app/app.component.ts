import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PrintPreviewModalComponent } from '@wsv2/shared-feature-print';

import { LlmStatusIndicatorComponent } from './shared/llm-status-indicator.component';
import { ToastComponent } from './shared/toast.component';

@Component({
  imports: [
    RouterModule,
    ToastComponent,
    LlmStatusIndicatorComponent,
    PrintPreviewModalComponent,
  ],
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.component.scss',
})
export class AppComponent {}
