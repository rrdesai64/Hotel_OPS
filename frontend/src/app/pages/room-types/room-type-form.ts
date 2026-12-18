import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { RoomTypeRequest } from '../../core/models';
import { ToastService } from '../../core/notify';
import { RoomTypeService } from '../../core/services';
import { FieldError } from '../../ui/field-error';
import { applyServerErrors, formatId, notBlank } from '../../ui/form-utils';
import { PageHeader } from '../../ui/page-header';

@Component({
  selector: 'app-room-type-form',
  imports: [ReactiveFormsModule, RouterLink, PageHeader, FieldError],
  template: `
    <app-page-header [title]="id === null ? 'Add room type' : 'Edit room type'" back="/room-types" backLabel="room types" />

    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (formError(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }

      <div class="form-grid">
        <div class="span-2">
          <label class="form-label" for="typeName">Name</label>
          <input id="typeName" class="form-control" formControlName="typeName" maxlength="60" autocomplete="off" />
          <app-field-error [control]="form.controls.typeName" label="Name" />
        </div>
        <div class="span-2">
          <label class="form-label" for="description">Description</label>
          <textarea id="description" class="form-control" rows="2" formControlName="description" maxlength="500"></textarea>
          <app-field-error [control]="form.controls.description" label="Description" />
        </div>
        <div>
          <label class="form-label" for="baseRate">Rate per night (INR)</label>
          <input id="baseRate" class="form-control" type="number" step="0.01" min="0" formControlName="baseRate" />
          <app-field-error [control]="form.controls.baseRate" label="Rate" />
        </div>
        <div>
          <label class="form-label" for="maxOccupancy">Maximum guests</label>
          <input id="maxOccupancy" class="form-control" type="number" min="1" max="10" formControlName="maxOccupancy" />
          <app-field-error [control]="form.controls.maxOccupancy" label="Maximum guests" />
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ id === null ? 'Save room type' : 'Save changes' }}</button>
        <a class="btn btn-outline-secondary" routerLink="/room-types">Cancel</a>
      </div>
    </form>
  `,
})
export class RoomTypeForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly svc = inject(RoomTypeService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly id = formatId(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    typeName: ['', [Validators.required, notBlank, Validators.maxLength(60)]],
    description: ['', [Validators.maxLength(500)]],
    baseRate: [null as number | null, [Validators.required, Validators.min(0.01)]],
    maxOccupancy: [2, [Validators.required, Validators.min(1), Validators.max(10)]],
  });

  constructor() {
    if (this.id !== null) {
      this.svc.get(this.id).subscribe({
        next: (t) =>
          this.form.patchValue({
            typeName: t.typeName,
            description: t.description ?? '',
            baseRate: t.baseRate,
            maxOccupancy: t.maxOccupancy,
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
    const body: RoomTypeRequest = {
      typeName: v.typeName.trim(),
      description: v.description.trim() || null,
      baseRate: v.baseRate as number,
      maxOccupancy: v.maxOccupancy,
    };
    this.saving.set(true);
    this.formError.set(null);
    const call = this.id === null ? this.svc.create(body) : this.svc.update(this.id, body);
    call.subscribe({
      next: (saved) => {
        this.toast.success(this.id === null ? 'Room type added' : 'Room type updated');
        void this.router.navigate(['/room-types', saved.roomTypeId]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
      },
    });
  }
}
