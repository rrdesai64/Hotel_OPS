import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { todayIso } from '../../core/dates';
import { HousekeepingTask, Reservation, Room, TASK_TYPES, TaskRequest, TaskType, label } from '../../core/models';
import { ToastService } from '../../core/notify';
import { HousekeepingService, ReservationService, RoomService } from '../../core/services';
import { FieldError } from '../../ui/field-error';
import { applyServerErrors, formatId } from '../../ui/form-utils';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-task-form',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, PageHeader, FieldError, StatusChip],
  template: `
    <app-page-header [title]="id === null ? 'Add housekeeping task' : 'Edit housekeeping task'" back="/housekeeping" backLabel="housekeeping" />

    @if (existing(); as t) {
      @if (t.taskStatus === 'COMPLETED') {
        <div class="notice">This task is <app-status-chip value="COMPLETED" /> and can no longer be changed.</div>
      }
    }

    @if (existing()?.taskStatus !== 'COMPLETED') {
      <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (formError(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }

        <div class="form-grid">
          <div>
            <label class="form-label" for="roomId">Room</label>
            <select id="roomId" class="form-select" formControlName="roomId">
              <option [ngValue]="null" disabled>Choose a room</option>
              @for (r of rooms(); track r.roomId) { <option [ngValue]="r.roomId">{{ r.roomNumber }} ({{ r.typeName }})</option> }
            </select>
            <app-field-error [control]="form.controls.roomId" label="Room" />
          </div>
          <div>
            <label class="form-label" for="taskType">Task type</label>
            <select id="taskType" class="form-select" formControlName="taskType">
              @for (t of taskTypes; track t) { <option [value]="t">{{ label(t) }}</option> }
            </select>
            <app-field-error [control]="form.controls.taskType" label="Task type" />
          </div>
          <div>
            <label class="form-label" for="taskDate">Task date</label>
            <input id="taskDate" class="form-control" type="date" formControlName="taskDate" />
            <app-field-error [control]="form.controls.taskDate" label="Task date" />
          </div>
          <div>
            <label class="form-label" for="assignedTo">Assigned to (optional)</label>
            <input id="assignedTo" class="form-control" formControlName="assignedTo" maxlength="80" autocomplete="off" />
            <app-field-error [control]="form.controls.assignedTo" label="Assignee" />
          </div>
          <div class="span-2">
            <label class="form-label" for="reservationId">Linked reservation (optional)</label>
            <select id="reservationId" class="form-select" formControlName="reservationId">
              <option [ngValue]="null">None</option>
              @for (r of roomReservations(); track r.reservationId) {
                <option [ngValue]="r.reservationId">{{ r.reservationNumber }}, {{ r.guestName }} ({{ r.checkInDate | date: 'd MMM' }} to {{ r.checkOutDate | date: 'd MMM' }})</option>
              }
            </select>
            <div class="form-hint">Only reservations for the chosen room are listed.</div>
            <app-field-error [control]="form.controls.reservationId" label="Reservation" />
          </div>
          <div class="span-2">
            <label class="form-label" for="remarks">Remarks (optional)</label>
            <textarea id="remarks" class="form-control" rows="2" formControlName="remarks" maxlength="500"></textarea>
            <app-field-error [control]="form.controls.remarks" label="Remarks" />
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ id === null ? 'Save task' : 'Save changes' }}</button>
          <a class="btn btn-outline-secondary" routerLink="/housekeeping">Cancel</a>
        </div>
      </form>
    }
  `,
})
export class TaskForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly taskSvc = inject(HousekeepingService);
  private readonly roomSvc = inject(RoomService);
  private readonly reservationSvc = inject(ReservationService);

  protected readonly id = formatId(this.route.snapshot.paramMap.get('id'));
  protected readonly label = label;
  protected readonly taskTypes = TASK_TYPES;
  protected readonly rooms = signal<Room[]>([]);
  protected readonly roomReservations = signal<Reservation[]>([]);
  protected readonly existing = signal<HousekeepingTask | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    roomId: [null as number | null, [Validators.required]],
    reservationId: [null as number | null],
    taskDate: [todayIso(), [Validators.required]],
    taskType: ['DAILY_CLEANING' as TaskType, [Validators.required]],
    assignedTo: ['', [Validators.maxLength(80)]],
    remarks: ['', [Validators.maxLength(500)]],
  });

  constructor() {
    this.roomSvc.list({ active: true }).subscribe((r) => this.rooms.set(r));

    this.form.controls.roomId.valueChanges.pipe(takeUntilDestroyed()).subscribe((roomId) => {
      this.loadReservations(roomId);
    });

    const preset = formatId(this.route.snapshot.queryParamMap.get('roomId'));
    if (preset !== null && this.id === null) {
      this.form.controls.roomId.setValue(preset);
    }

    if (this.id !== null) {
      this.taskSvc.get(this.id).subscribe({
        next: (t) => {
          this.existing.set(t);
          this.form.patchValue({
            roomId: t.roomId,
            reservationId: t.reservationId,
            taskDate: t.taskDate,
            taskType: t.taskType,
            assignedTo: t.assignedTo ?? '',
            remarks: t.remarks ?? '',
          });
          if (t.taskStatus !== 'PENDING') {
            this.form.controls.roomId.disable({ emitEvent: false });
          }
        },
        error: (e: ApiError) => this.formError.set(e.message),
      });
    }
  }

  private loadReservations(roomId: number | null): void {
    if (roomId === null) {
      this.roomReservations.set([]);
      return;
    }
    this.reservationSvc.list({ roomId }).subscribe((list) => {
      this.roomReservations.set(list);
      const current = this.form.controls.reservationId.value;
      if (current !== null && !list.some((r) => r.reservationId === current)) {
        this.form.controls.reservationId.setValue(null);
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: TaskRequest = {
      roomId: v.roomId as number,
      reservationId: v.reservationId,
      taskDate: v.taskDate,
      taskType: v.taskType,
      assignedTo: v.assignedTo.trim() || null,
      taskStatus: null,
      remarks: v.remarks.trim() || null,
    };
    this.saving.set(true);
    this.formError.set(null);
    const call = this.id === null ? this.taskSvc.create(body) : this.taskSvc.update(this.id, body);
    call.subscribe({
      next: () => {
        this.toast.success(this.id === null ? 'Task added' : 'Task updated');
        void this.router.navigate(['/housekeeping']);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
      },
    });
  }
}
