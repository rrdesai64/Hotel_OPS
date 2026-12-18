import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { GuestRequest, IDENTITY_TYPES, IdentityType, label } from '../../core/models';
import { ToastService } from '../../core/notify';
import { GuestService } from '../../core/services';
import { FieldError } from '../../ui/field-error';
import { applyServerErrors, formatId, notBlank } from '../../ui/form-utils';
import { PageHeader } from '../../ui/page-header';

@Component({
  selector: 'app-guest-form',
  imports: [ReactiveFormsModule, RouterLink, PageHeader, FieldError],
  template: `
    <app-page-header [title]="id === null ? 'Register guest' : 'Edit guest'" back="/guests" backLabel="guests" />

    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (formError(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }

      <div class="form-grid">
        <div class="span-2">
          <label class="form-label" for="fullName">Full name</label>
          <input id="fullName" class="form-control" formControlName="fullName" maxlength="100" autocomplete="off" />
          <app-field-error [control]="form.controls.fullName" label="Full name" />
        </div>
        <div>
          <label class="form-label" for="phone">Phone</label>
          <input id="phone" class="form-control" type="tel" formControlName="phone" maxlength="20" autocomplete="off" />
          <app-field-error [control]="form.controls.phone" label="Phone"
            patternMessage="Use 7 to 20 digits; + ( ) - and spaces are allowed" />
        </div>
        <div>
          <label class="form-label" for="email">Email (optional)</label>
          <input id="email" class="form-control" type="email" formControlName="email" maxlength="120" autocomplete="off" />
          <app-field-error [control]="form.controls.email" label="Email" />
        </div>
        <div class="span-2">
          <label class="form-label" for="address">Address (optional)</label>
          <input id="address" class="form-control" formControlName="address" maxlength="255" autocomplete="off" />
          <app-field-error [control]="form.controls.address" label="Address" />
        </div>
        <div>
          <label class="form-label" for="identityType">Identity document</label>
          <select id="identityType" class="form-select" formControlName="identityType">
            @for (t of identityTypes; track t) { <option [value]="t">{{ label(t) }}</option> }
          </select>
          <app-field-error [control]="form.controls.identityType" label="Identity document" />
        </div>
        <div>
          <label class="form-label" for="identityReference">Document number</label>
          <input id="identityReference" class="form-control" formControlName="identityReference" maxlength="50" autocomplete="off" />
          <app-field-error [control]="form.controls.identityReference" label="Document number" />
        </div>
        <div>
          <label class="form-label" for="guestCode">Guest code (optional)</label>
          <input id="guestCode" class="form-control" formControlName="guestCode" maxlength="20" autocomplete="off" />
          <div class="form-hint">Leave blank to generate one.</div>
          <app-field-error [control]="form.controls.guestCode" label="Guest code"
            patternMessage="Use 3 to 20 letters, digits or hyphens" />
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ id === null ? 'Save guest' : 'Save changes' }}</button>
        <a class="btn btn-outline-secondary" routerLink="/guests">Cancel</a>
      </div>
    </form>
  `,
})
export class GuestForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly svc = inject(GuestService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly id = formatId(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  protected readonly label = label;
  protected readonly identityTypes = IDENTITY_TYPES;
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    guestCode: ['', [Validators.pattern(/^$|^[A-Za-z0-9-]{3,20}$/)]],
    fullName: ['', [Validators.required, notBlank, Validators.minLength(2), Validators.maxLength(100)]],
    phone: ['', [Validators.required, notBlank, Validators.pattern(/^\+?[0-9 ()-]{7,20}$/)]],
    email: ['', [Validators.email, Validators.maxLength(120)]],
    address: ['', [Validators.maxLength(255)]],
    identityType: ['PASSPORT' as IdentityType, [Validators.required]],
    identityReference: ['', [Validators.required, notBlank, Validators.maxLength(50)]],
  });

  constructor() {
    if (this.id !== null) {
      this.svc.get(this.id).subscribe({
        next: (g) =>
          this.form.patchValue({
            guestCode: g.guestCode,
            fullName: g.fullName,
            phone: g.phone,
            email: g.email ?? '',
            address: g.address ?? '',
            identityType: g.identityType,
            identityReference: g.identityReference,
          }),
        error: (e: ApiError) => this.formError.set(e.message),
      });
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: GuestRequest = {
      guestCode: v.guestCode.trim() || null,
      fullName: v.fullName.trim(),
      phone: v.phone.trim(),
      email: v.email.trim() || null,
      address: v.address.trim() || null,
      identityType: v.identityType,
      identityReference: v.identityReference.trim(),
    };
    this.saving.set(true);
    this.formError.set(null);
    const call = this.id === null ? this.svc.create(body) : this.svc.update(this.id, body);
    call.subscribe({
      next: (saved) => {
        this.toast.success(this.id === null ? `${saved.fullName} registered` : `${saved.fullName} updated`);
        void this.router.navigate(['/guests', saved.guestId]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
      },
    });
  }
}
