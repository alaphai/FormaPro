import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, map, of } from 'rxjs';
import { ApiService, errorMessage, fieldErrors } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { downloadCsv, formatDate, formatMoney, normalize, todayIso } from '../core/format';
import { ColumnDef, FieldDef, ModuleDef, ModuleKey, Option, Row } from '../core/models';
import { MODULES, isModuleKey } from '../core/modules.config';
import { ToastService } from '../core/toast.service';
import { ConfirmDialogComponent } from '../shared/confirm-dialog.component';

/** Modules à charger pour afficher les noms à la place des identifiants. */
const EXTRA_LOOKUPS: Partial<Record<ModuleKey, ModuleKey[]>> = {
  enrollments: ['employees', 'trainings'],
  attendances: ['employees', 'trainings']
};

function dateRange(startKey: string, endKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const start = group.get(startKey)?.value as string | null;
    const end = group.get(endKey)?.value as string | null;
    return start && end && end < start ? { dateRange: true } : null;
  };
}

@Component({
  selector: 'app-module',
  standalone: true,
  imports: [ReactiveFormsModule, ConfirmDialogComponent],
  template: `
    @if (def(); as d) {
      <header class="page-head">
        <div>
          <p class="eyebrow">MODULE</p>
          <h1>{{ d.title }}</h1>
          <p class="muted">{{ d.description }}</p>
        </div>
        @if (auth.canWrite()) {
          <button type="button" class="primary" (click)="openForm(null)" [disabled]="loading() || !!error()">
            + Ajouter {{ withArticle(d) }}
          </button>
        }
      </header>

      <section class="panel">
        <div class="toolbar">
          <input class="search" type="search" placeholder="Rechercher dans {{ d.title.toLowerCase() }}..."
                 aria-label="Rechercher" [value]="query()" (input)="onSearch($event)">
          <div class="toolbar-right">
            <span class="count">{{ filtered().length }} résultat{{ filtered().length > 1 ? 's' : '' }}</span>
            <button type="button" class="ghost" (click)="exportCsv()" [disabled]="!filtered().length">Exporter en CSV</button>
          </div>
        </div>

        @if (loading()) {
          <div class="skeleton" aria-busy="true">
            @for (i of [1, 2, 3, 4, 5]; track i) { <div class="skeleton-row"></div> }
          </div>
        } @else if (error()) {
          <div class="state error-state" role="alert">
            <p>{{ error() }}</p>
            <button type="button" class="primary" (click)="load()">Réessayer</button>
          </div>
        } @else if (!rows().length) {
          <div class="state">
            <strong>Aucun enregistrement pour le moment.</strong>
            @if (auth.canWrite()) { <p>Cliquez sur « Ajouter » pour créer le premier.</p> }
          </div>
        } @else if (!filtered().length) {
          <div class="state"><strong>Aucun résultat pour « {{ query() }} ».</strong></div>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  @for (c of d.columns; track c.key) {
                    <th scope="col" [attr.aria-sort]="ariaSort(c)">
                      <button type="button" class="sort" (click)="toggleSort(c)">
                        {{ c.label }}<span class="sort-icon">{{ sortIcon(c) }}</span>
                      </button>
                    </th>
                  }
                  @if (auth.canWrite()) { <th scope="col"><span class="sr-only">Actions</span></th> }
                </tr>
              </thead>
              <tbody>
                @for (r of pageRows(); track r.id) {
                  <tr>
                    @for (c of d.columns; track c.key) {
                      <td>
                        @if (c.kind === 'status') {
                          @if (option(c, r); as o) { <span class="badge" [class]="'badge ' + (o.tone ?? 'muted')">{{ o.label }}</span> }
                          @else { {{ display(c, r) }} }
                        } @else {
                          {{ display(c, r) }}
                        }
                      </td>
                    }
                    @if (auth.canWrite()) {
                      <td class="actions">
                        <button type="button" class="link-btn" (click)="openForm(r)">Modifier</button>
                        <button type="button" class="danger-btn" (click)="deleting.set(r)">Supprimer</button>
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="pager">
            <label>Lignes par page
              <select [value]="pageSize()" (change)="onPageSize($event)">
                <option value="10">10</option><option value="25">25</option><option value="50">50</option>
              </select>
            </label>
            <span>{{ rangeLabel() }}</span>
            <div class="pager-buttons">
              <button type="button" class="ghost" (click)="goTo(currentPage() - 1)" [disabled]="currentPage() <= 1">Précédent</button>
              <button type="button" class="ghost" (click)="goTo(currentPage() + 1)" [disabled]="currentPage() >= pageCount()">Suivant</button>
            </div>
          </div>
        }
      </section>

      @if (editing(); as current) {
        <div class="overlay">
          <div class="modal" role="dialog" aria-modal="true" [attr.aria-label]="formTitle()">
            <h2>{{ formTitle() }}</h2>
            <form [formGroup]="form()" (ngSubmit)="save()" novalidate>
              <div class="form-grid">
                @for (f of d.fields; track f.key) {
                  <div class="field" [class.full]="f.type === 'textarea'">
                    <label [for]="'f-' + f.key">{{ f.label }}@if (f.required) { <span class="req"> *</span> }</label>
                    @switch (f.type) {
                      @case ('textarea') {
                        <textarea [id]="'f-' + f.key" [formControlName]="f.key" rows="3" [attr.maxlength]="f.maxlength"
                                  [attr.aria-invalid]="!!errorOf(f)"></textarea>
                      }
                      @case ('select') {
                        <select [id]="'f-' + f.key" [formControlName]="f.key" [attr.aria-invalid]="!!errorOf(f)">
                          <option value="">— Choisir —</option>
                          @for (o of f.options ?? []; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
                        </select>
                      }
                      @case ('ref') {
                        <select [id]="'f-' + f.key" [formControlName]="f.key" [attr.aria-invalid]="!!errorOf(f)">
                          <option value="">— Choisir —</option>
                          @for (o of refOptions()[f.ref!] ?? []; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
                        </select>
                      }
                      @case ('number') {
                        <input [id]="'f-' + f.key" type="number" [formControlName]="f.key" inputmode="decimal"
                               [attr.min]="f.min" [attr.max]="f.max" [attr.step]="f.step ?? 'any'" [attr.aria-invalid]="!!errorOf(f)">
                      }
                      @default {
                        <input [id]="'f-' + f.key" [type]="f.type" [formControlName]="f.key" [attr.maxlength]="f.maxlength"
                               [attr.placeholder]="f.placeholder" [attr.aria-invalid]="!!errorOf(f)">
                      }
                    }
                    @if (errorOf(f); as message) { <small class="field-error">{{ message }}</small> }
                    @else if (f.help) { <small class="field-help">{{ f.help }}</small> }
                  </div>
                }
              </div>

              @if (formError()) { <div class="alert error" role="alert">{{ formError() }}</div> }

              <div class="modal-actions">
                <button type="button" class="ghost" (click)="closeForm()" [disabled]="saving()">Annuler</button>
                <button type="submit" class="primary" [disabled]="saving()">
                  {{ saving() ? 'Enregistrement...' : (current === 'new' ? 'Créer' : 'Enregistrer') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (deleting(); as row) {
        <app-confirm title="Supprimer cet élément ?"
                     [message]="'« ' + rowLabel(row) + ' » sera supprimé définitivement.'"
                     [detail]="d.deleteWarning ?? ''" confirmLabel="Supprimer" [busy]="deleteBusy()"
                     (confirmed)="confirmDelete(row)" (cancelled)="deleting.set(null)" />
      }
    }`
})
export class ModuleComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  readonly auth = inject(AuthService);

  readonly def = signal<ModuleDef | null>(null);
  readonly rows = signal<Row[]>([]);
  readonly lookups = signal<Partial<Record<ModuleKey, Row[]>>>({});
  readonly loading = signal(true);
  readonly error = signal('');

  readonly query = signal('');
  readonly sortKey = signal<string | null>(null);
  readonly sortDir = signal<1 | -1>(1);
  readonly page = signal(1);
  readonly pageSize = signal(10);

  readonly editing = signal<Row | 'new' | null>(null);
  readonly form = signal<FormGroup>(new FormGroup({}));
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly deleting = signal<Row | null>(null);
  readonly deleteBusy = signal(false);

  private requestId = 0;

  readonly refOptions = computed(() => {
    const out: Partial<Record<ModuleKey, Option[]>> = {};
    const lookups = this.lookups();
    for (const key of Object.keys(lookups) as ModuleKey[]) {
      out[key] = (lookups[key] ?? [])
        .map(row => ({ value: row.id, label: this.lookupLabel(key, row.id) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    }
    return out;
  });

  readonly filtered = computed(() => {
    const def = this.def();
    if (!def) return [];
    const q = normalize(this.query().trim());
    let list = this.rows();
    if (q) list = list.filter(row => def.columns.some(col => normalize(this.display(col, row)).includes(q)));

    const key = this.sortKey();
    const col = def.columns.find(c => c.key === key);
    if (col) {
      const dir = this.sortDir();
      const numeric = col.kind === 'number' || col.kind === 'money' || col.kind === 'level';
      list = [...list].sort((a, b) => {
        if (numeric) return (Number(a[col.key] ?? -1) - Number(b[col.key] ?? -1)) * dir;
        const left = col.kind === 'date' ? String(a[col.key] ?? '') : this.display(col, a);
        const right = col.kind === 'date' ? String(b[col.key] ?? '') : this.display(col, b);
        return left.localeCompare(right, 'fr', { numeric: true, sensitivity: 'base' }) * dir;
      });
    }
    return list;
  });

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  readonly currentPage = computed(() => Math.min(this.page(), this.pageCount()));
  readonly pageRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });
  readonly rangeLabel = computed(() => {
    const total = this.filtered().length;
    const start = (this.currentPage() - 1) * this.pageSize();
    return `${start + 1}–${Math.min(start + this.pageSize(), total)} sur ${total}`;
  });

  constructor() {
    this.route.paramMap
      .pipe(map(params => params.get('module')), takeUntilDestroyed())
      .subscribe(key => {
        if (!isModuleKey(key)) {
          this.router.navigateByUrl('/');
          return;
        }
        const def = MODULES[key];
        this.def.set(def);
        this.title.setTitle(`${def.title} · FormaPro`);
        this.query.set('');
        this.sortKey.set(null);
        this.page.set(1);
        this.editing.set(null);
        this.deleting.set(null);
        this.rows.set([]);
        this.load();
      });
  }

  // ----- chargement -----

  load(silent = false): void {
    const def = this.def();
    if (!def) return;
    if (!silent) this.loading.set(true);
    this.error.set('');

    const refs = this.lookupModules(def);
    const id = ++this.requestId;
    forkJoin({
      rows: this.api.list(def.key),
      lookups: refs.length ? forkJoin(refs.map(ref => this.api.list(ref))) : of([] as Row[][])
    }).subscribe({
      next: ({ rows, lookups }) => {
        if (id !== this.requestId) return;
        const byModule: Partial<Record<ModuleKey, Row[]>> = {};
        refs.forEach((ref, index) => { byModule[ref] = lookups[index]; });
        this.lookups.set(byModule);
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: err => {
        if (id !== this.requestId) return;
        this.error.set(errorMessage(err));
        this.loading.set(false);
      }
    });
  }

  private lookupModules(def: ModuleDef): ModuleKey[] {
    const refs = new Set<ModuleKey>();
    for (const item of [...def.fields, ...def.columns]) {
      if (item.ref && item.ref !== def.key) {
        refs.add(item.ref);
        (EXTRA_LOOKUPS[item.ref] ?? []).forEach(extra => refs.add(extra));
      }
    }
    return [...refs];
  }

  // ----- affichage -----

  lookupLabel(module: ModuleKey, id: unknown): string {
    const row = (this.lookups()[module] ?? []).find(r => r.id === id);
    if (!row) return '— supprimé —';
    switch (module) {
      case 'employees': return `${row['firstName'] ?? ''} ${row['lastName'] ?? ''}`.trim();
      case 'skills': return String(row['name'] ?? '');
      case 'trainings': return String(row['title'] ?? '');
      case 'enrollments':
        return `${this.lookupLabel('employees', row['employeeId'])} · ${this.lookupLabel('trainings', row['trainingId'])}`;
      default: return row.id;
    }
  }

  option(col: ColumnDef, row: Row): Option | undefined {
    return col.options?.find(o => o.value === row[col.key]);
  }

  display(col: ColumnDef, row: Row): string {
    const value = row[col.key];
    switch (col.kind) {
      case 'date': return formatDate(value);
      case 'money': return formatMoney(value);
      case 'status': return this.option(col, row)?.label ?? (value ?? '');
      case 'level': return value === null || value === undefined ? '' : `${value}/5`;
      case 'ref': return value ? this.lookupLabel(col.ref!, value) : '';
      default: return value === null || value === undefined ? '' : String(value);
    }
  }

  /** Texte court qui identifie une ligne (confirmation de suppression). */
  rowLabel(row: Row): string {
    const def = this.def();
    const first = def?.columns[0];
    return (first && this.display(first, row)) || 'cet élément';
  }

  formTitle(): string {
    const def = this.def();
    const verb = this.editing() === 'new' ? 'Ajouter' : 'Modifier';
    return def ? `${verb} ${this.withArticle(def)}` : verb;
  }

  /** « le collaborateur », « l'évaluation »... */
  withArticle(def: ModuleDef): string {
    return def.article.endsWith('\'') ? `${def.article}${def.singular}` : `${def.article} ${def.singular}`;
  }

  // ----- recherche, tri, pagination -----

  onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  toggleSort(col: ColumnDef): void {
    if (this.sortKey() === col.key) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(col.key); this.sortDir.set(1); }
    this.page.set(1);
  }

  sortIcon(col: ColumnDef): string {
    return this.sortKey() === col.key ? (this.sortDir() === 1 ? ' ▲' : ' ▼') : '';
  }

  ariaSort(col: ColumnDef): string {
    if (this.sortKey() !== col.key) return 'none';
    return this.sortDir() === 1 ? 'ascending' : 'descending';
  }

  onPageSize(event: Event): void {
    this.pageSize.set(Number((event.target as HTMLSelectElement).value));
    this.page.set(1);
  }

  goTo(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.pageCount()));
  }

  exportCsv(): void {
    const def = this.def();
    if (!def) return;
    downloadCsv(
      `forma_pro_${def.key}_${todayIso()}.csv`,
      def.columns.map(c => c.label),
      this.filtered().map(row => def.columns.map(c => this.display(c, row)))
    );
  }

  // ----- formulaire -----

  openForm(row: Row | null): void {
    const def = this.def();
    if (!def) return;
    const controls: Record<string, FormControl> = {};
    for (const field of def.fields) {
      controls[field.key] = new FormControl(row ? this.initialValue(field, row) : this.defaultValue(field), this.validators(field));
    }
    const validators = def.dateRange ? [dateRange(def.dateRange[0], def.dateRange[1])] : [];
    this.form.set(new FormGroup(controls, { validators }));
    this.formError.set('');
    this.editing.set(row ?? 'new');
  }

  closeForm(): void {
    if (this.saving()) return;
    this.editing.set(null);
  }

  private validators(field: FieldDef): ValidatorFn[] {
    const list: ValidatorFn[] = [];
    if (field.required) list.push(Validators.required);
    if (field.maxlength) list.push(Validators.maxLength(field.maxlength));
    if (field.type === 'email') list.push(Validators.email);
    if (field.type === 'number') {
      if (field.min !== undefined) list.push(Validators.min(field.min));
      if (field.max !== undefined) list.push(Validators.max(field.max));
    }
    return list;
  }

  private initialValue(field: FieldDef, row: Row): unknown {
    const value = row[field.key];
    if (value === null || value === undefined) return field.type === 'number' ? null : '';
    if (field.type === 'select') return String(value);
    if (field.type === 'date') return String(value).slice(0, 10);
    return value;
  }

  private defaultValue(field: FieldDef): unknown {
    if (field.key === 'status' && field.options?.length) return field.options[0].value;
    if (field.key === 'capacity') return 10;
    if (field.key === 'cost') return 0;
    if (['evaluatedAt', 'issuedAt', 'sessionDate'].includes(field.key)) return todayIso();
    return field.type === 'number' ? null : '';
  }

  errorOf(field: FieldDef): string {
    const form = this.form();
    const control = form.get(field.key);
    if (!control || !(control.touched || control.dirty)) return '';
    const errors = control.errors;
    if (errors) {
      if (errors['server']) return String(errors['server']);
      if (errors['required']) return 'Champ obligatoire';
      if (errors['email']) return 'Adresse e-mail invalide';
      if (errors['maxlength']) return `${errors['maxlength'].requiredLength} caractères maximum`;
      if (errors['min']) return `Valeur minimale : ${errors['min'].min}`;
      if (errors['max']) return `Valeur maximale : ${errors['max'].max}`;
    }
    if (this.def()?.dateRange?.[1] === field.key && form.errors?.['dateRange']) {
      return 'La date de fin doit être postérieure à la date de début';
    }
    return '';
  }

  save(): void {
    const def = this.def();
    const current = this.editing();
    if (!def || current === null || this.saving()) return;

    const form = this.form();
    form.markAllAsTouched();
    if (form.invalid) {
      this.formError.set('Corrigez les champs en erreur.');
      return;
    }

    const isEdit = current !== 'new';
    const payload: Record<string, unknown> = {};
    for (const field of def.fields) {
      let value = form.get(field.key)?.value as unknown;
      if (typeof value === 'string') value = value.trim();
      const empty = value === '' || value === null || value === undefined;
      // À la modification, une valeur vidée est envoyée pour être effacée côté serveur
      if (!empty) payload[field.key] = value;
      else if (isEdit) payload[field.key] = null;
    }

    this.saving.set(true);
    this.formError.set('');
    const request = isEdit
      ? this.api.update(def.key, (current as Row).id, payload)
      : this.api.create(def.key, payload);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.toast.success(isEdit ? 'Modification enregistrée.' : 'Élément ajouté.');
        this.load(true);
      },
      error: err => {
        this.saving.set(false);
        let matched = false;
        for (const [key, message] of Object.entries(fieldErrors(err))) {
          const control = form.get(key);
          if (control) {
            control.setErrors({ server: message });
            control.markAsTouched();
            matched = true;
          }
        }
        this.formError.set(matched ? 'Corrigez les champs en erreur.' : errorMessage(err));
      }
    });
  }

  confirmDelete(row: Row): void {
    const def = this.def();
    if (!def || this.deleteBusy()) return;
    this.deleteBusy.set(true);
    this.api.remove(def.key, row.id).subscribe({
      next: () => {
        this.deleteBusy.set(false);
        this.deleting.set(null);
        this.toast.success('Élément supprimé.');
        this.load(true);
      },
      error: err => {
        this.deleteBusy.set(false);
        this.deleting.set(null);
        this.toast.error(errorMessage(err));
      }
    });
  }
}
