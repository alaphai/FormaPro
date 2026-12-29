import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { formatDate } from '../core/format';
import { DashboardStats } from '../core/models';
import { STATUS_LABELS } from '../core/modules.config';

interface Bar { label: string; value: number; percent: number; }

function bars(data: Record<string, number> | undefined, labels?: Record<string, string>): Bar[] {
  const entries = Object.entries(data ?? {});
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return entries.map(([key, value]) => ({ label: labels?.[key] ?? key, value, percent: Math.round((value / max) * 100) }));
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">VUE D'ENSEMBLE</p>
        <h1>Tableau de bord</h1>
        <p class="muted">Bonjour {{ auth.session()?.fullName }}, voici l'état de vos formations et compétences.</p>
      </div>
      <button type="button" class="ghost" (click)="load()" [disabled]="loading()">Actualiser</button>
    </header>

    @if (stats(); as s) {
      <section class="kpis">
        <a class="kpi" routerLink="/employees"><span>Collaborateurs</span><strong>{{ s.employees }}</strong><small>{{ plural(s.activeEmployees, 'actif', 'actifs') }}</small></a>
        <a class="kpi" routerLink="/trainings"><span>Formations</span><strong>{{ s.trainings }}</strong><small>{{ plural(s.upcomingTrainings, 'planifiée', 'planifiées') }}</small></a>
        <a class="kpi" routerLink="/skills"><span>Compétences</span><strong>{{ s.skills }}</strong><small>{{ plural(s.evaluations, 'évaluation', 'évaluations') }}</small></a>
        <a class="kpi" routerLink="/certificates"><span>Certificats</span><strong>{{ s.certificates }}</strong><small>{{ plural(s.issuedCertificates, 'délivré', 'délivrés') }}</small></a>
      </section>

      <section class="grid-2">
        <article class="panel">
          <h2>Inscriptions</h2>
          <div class="ring-row">
            <div class="ring" [style.--p]="s.completionRate" role="img" [attr.aria-label]="s.completionRate + ' % de formations terminées'">
              <span>{{ s.completionRate }}%</span>
            </div>
            <p class="muted">des inscriptions actives sont terminées<br><a routerLink="/enrollments">{{ plural(s.enrollments, 'inscription', 'inscriptions') }} au total</a></p>
          </div>
          @for (b of enrollmentBars(); track b.label) {
            <div class="bar-row"><span>{{ b.label }}</span><div class="bar"><i [style.width.%]="b.percent"></i></div><b>{{ b.value }}</b></div>
          } @empty { <p class="muted">Aucune inscription.</p> }
        </article>

        <article class="panel">
          <h2>Collaborateurs par département</h2>
          @for (b of departmentBars(); track b.label) {
            <div class="bar-row"><span>{{ b.label }}</span><div class="bar"><i [style.width.%]="b.percent"></i></div><b>{{ b.value }}</b></div>
          } @empty { <p class="muted">Aucun collaborateur.</p> }
        </article>
      </section>

      <section class="grid-2">
        <article class="panel">
          <h2>Prochaines formations</h2>
          @for (t of s.nextTrainings; track t.id) {
            <div class="list-row">
              <div><strong>{{ t['title'] }}</strong><small>{{ t['location'] || 'Lieu à définir' }}</small></div>
              <span class="badge info">{{ date(t['startDate']) }}</span>
            </div>
          } @empty { <p class="muted">Aucune formation planifiée à venir.</p> }
          <a class="more" routerLink="/trainings">Toutes les formations →</a>
        </article>

        <article class="panel">
          <h2>Compétences à renforcer</h2>
          @for (g of s.skillGaps; track g.skill) {
            <div class="list-row">
              <div><strong>{{ g.skill }}</strong><small>{{ g.employees }} collaborateur{{ g.employees > 1 ? 's' : '' }} sous le niveau cible</small></div>
              <span class="badge warn">écart moyen {{ g.averageGap }}</span>
            </div>
          } @empty { <p class="muted">Aucun écart : renseignez les niveaux cibles dans les évaluations.</p> }
          <a class="more" routerLink="/evaluations">Toutes les évaluations →</a>
        </article>
      </section>
    } @else if (error()) {
      <div class="state error-state" role="alert">
        <p>{{ error() }}</p>
        <button type="button" class="primary" (click)="load()">Réessayer</button>
      </div>
    } @else {
      <div class="kpis">@for (i of [1, 2, 3, 4]; track i) { <div class="kpi skeleton-card"></div> }</div>
    }`
})
export class DashboardComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly enrollmentBars = computed(() => bars(this.stats()?.enrollmentsByStatus, STATUS_LABELS));
  readonly departmentBars = computed(() => bars(this.stats()?.employeesByDepartment));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.dashboard().subscribe({
      next: stats => { this.stats.set(stats); this.loading.set(false); },
      error: err => {
        this.loading.set(false);
        if (this.stats()) this.toast.error(errorMessage(err));
        else this.error.set(errorMessage(err));
      }
    });
  }

  plural(count: number, one: string, many: string): string {
    return `${count} ${count > 1 ? many : one}`;
  }

  date(value: unknown): string {
    return formatDate(value);
  }
}
