import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { RoomRequest, RoomStatus, RoomType, label } from '../../core/models';
import { ToastService } from '../../core/notify';
import { RoomService, RoomTypeService } from '../../core/services';
import { FieldError } from '../../ui/field-error';
import { applyServerErrors, formatId, notBlank } from '../../ui/form-utils';
import { PageHeader } from '../../ui/page-header';

@Component({
  selector: 'app-room-form',
  imports: [ReactiveFormsModule, RouterLink, PageHeader, FieldError],
  template: `
    <app-page-header [title]="id === null ? 'Add room' : 'Edit room'" back="/rooms" backLabel="rooms" />

    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (formError(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
      @if (occupied()) {
        <div class="notice">This room is occupied, so its status is changed by checking the guest out.</div>
      }

      <div class="form-grid">
        <div>
          <label class="form-label" for="roomNumber">Room number</label>
          <input id="roomNumber" class="form-control" formControlName="roomNumber" maxlength="10" autocomplete="off" />
          <app-field-error [control]="form.controls.roomNumber" label="Room number"
            patternMessage="Use 1 to 10 letters, digits or hyphens" />
        </div>
        <div>
          <label class="form-label" for="floor">Floor</label>
          <input id="floor" class="form-control" type="number" min="0" max="100" formControlName="floor" />
          <app-field-error [control]="form.controls.floor" label="Floor" />
        </div>
        <div>
          <label class="form-label" for="roomTypeId">Room type</label>
          <select id="roomTypeId" class="form-select" formControlName="roomTypeId">
            <option [ngValue]="null" disabled>Choose a type</option>
            @for (t of types(); track t.roomTypeId) { <option [ngValue]="t.roomTypeId">{{ t.typeName }}</option> }
          </select>
          <app-field-error [control]="form.controls.roomTypeId" label="Room type" />
        </div>
        <div>
          <label class="form-label" for="roomStatus">Status</label>
          <select id="roomStatus" class="form-select" formControlName="roomStatus">
            @if (occupied()) { <option value="OCCUPIED">Occupied</option> }
            @for (s of settable; track s) { <option [value]="s">{{ label(s) }}</option> }
          </select>
          <app-field-error [control]="form.controls.roomStatus" label="Status" />
        </div>
        <div class="span-2 form-check ms-1">
          <input id="active" class="form-check-input" type="checkbox" formControlName="active" />
          <label class="form-check-label" for="active">Active (inactive rooms cannot be booked)</label>
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ id === null ? 'Save room' : 'Save changes' }}</button>
        <a class="btn btn-outline-secondary" routerLink="/rooms">Cancel</a>
      </div>
    </form>
  `,
})
export class RoomForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly svc = inject(RoomService);
  private readonly typeSvc = inject(RoomTypeService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  protected readonly id = formatId(this.route.snapshot.paramMap.get('id'));
  protected readonly label = label;
  protected readonly settable: RoomStatus[] = ['READY', 'CLEANING', 'OUT_OF_SERVICE'];
  protected readonly types = signal<RoomType[]>([]);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly occupied = signal(false);

  protected readonly form = this.fb.group({
    roomNumber: ['', [Validators.required, notBlank, Validators.pattern(/^[A-Za-z0-9-]{1,10}$/)]],
    floor: [1 as number | null, [Validators.required, Validators.min(0), Validators.max(100)]],
    roomTypeId: [null as number | null, [Validators.required]],
    roomStatus: ['READY' as RoomStatus, [Validators.required]],
    active: [true],
  });

  constructor() {
    this.typeSvc.list().subscribe((t) => this.types.set(t));
    const preset = formatId(this.route.snapshot.queryParamMap.get('roomTypeId'));
    if (preset !== null) {
      this.form.patchValue({ roomTypeId: preset });
    }
    if (this.id !== null) {
      this.svc.get(this.id).subscribe({
        next: (r) => {
          this.form.patchValue({
            roomNumber: r.roomNumber,
            floor: r.floor,
            roomTypeId: r.roomTypeId,
            roomStatus: r.roomStatus,
            active: r.active,
          });
          if (r.roomStatus === 'OCCUPIED') {
            this.occupied.set(true);
            this.form.controls.roomStatus.disable();
          }
        },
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
    const body: RoomRequest = {
      roomNumber: v.roomNumber.trim(),
      floor: v.floor as number,
      roomTypeId: v.roomTypeId as number,
      roomStatus: this.occupied() ? null : v.roomStatus,
      active: v.active,
    };
    this.saving.set(true);
    this.formError.set(null);
    const call = this.id === null ? this.svc.create(body) : this.svc.update(this.id, body);
    call.subscribe({
      next: (saved) => {
        this.toast.success(this.id === null ? `Room ${saved.roomNumber} added` : `Room ${saved.roomNumber} updated`);
        void this.router.navigate(['/rooms', saved.roomId]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
      },
    });
  }
}
