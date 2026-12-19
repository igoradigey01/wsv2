import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { PrintPreviewModalComponent } from '@wsv2/shared-feature-print';

import { LlmStatusIndicatorComponent } from './shared/llm-status-indicator.component';
import { ToastComponent } from './shared/toast.component';
import { AuthService } from './shared/auth.service';
import { CounterpartyAccessService } from './shared/counterparty-access.service';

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
export class AppComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly access = inject(CounterpartyAccessService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.auth.loadCurrentUser();
    this.access.ensureLoaded();
  }

  logout(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigateByUrl('/login');
    });
  }
}
