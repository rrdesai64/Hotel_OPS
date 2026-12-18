import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { todayIso } from '../../core/dates';
import { HousekeepingTask, Reservation, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { HousekeepingService, ReservationService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-reservation-detail',
  imports: [RouterLink, CurrencyPipe, DatePipe, PageHeader, StatusChip],
  template: `
    @if (error(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
    @if (res(); as r) {
      <app-page-header [title]="r.reservationNumber" back="/reservations" backLabel="reservations">
        @if (r.bookingStatus === 'CONFIRMED' && r.checkInDate <= today && today < r.checkOutDate) {
          <button type="button" class="btn btn-primary" (click)="checkIn(r)">Check in</button>
        }
        @if (r.bookingStatus === 'CHECKED_IN') {
          <button type="button" class="btn btn-primary" (click)="checkOut(r)">Check out</button>
        }
        @if (r.bookingStatus === 'CONFIRMED' || r.bookingStatus === 'CHECKED_IN') {
          <a class="btn btn-outline-secondary" [routerLink]="['/reservations', r.reservationId, 'edit']">Edit</a>
        }
        @if (r.bookingStatus === 'CONFIRMED') {
          <button type="button" class="btn btn-outline-danger" (click)="cancel(r)">Cancel reservation</button>
        }
        @if (r.bookingStatus === 'CANCELLED') {
          <button type="button" class="btn btn-outline-danger" (click)="remove(r)">Delete</button>
        }
      </app-page-header>

      <div class="detail-grid">
        <section class="panel">
          <h2>Stay</h2>
          <dl class="kv">
            <dt>Status</dt><dd><app-status-chip [value]="r.bookingStatus" /></dd>
            <dt>Guest</dt><dd><a [routerLink]="['/guests', r.guestId]">{{ r.guestName }}</a> <span class="muted">{{ r.guestCode }}</span></dd>
            <dt>Room</dt><dd><a [routerLink]="['/rooms', r.roomId]">{{ r.roomNumber }}</a>, {{ r.typeName }}</dd>
            <dt>Check-in</dt><dd>{{ r.checkInDate | date: 'EEE, d MMM y' }}</dd>
            <dt>Check-out</dt><dd>{{ r.checkOutDate | date: 'EEE, d MMM y' }}</dd>
            <dt>Nights</dt><dd>{{ r.nights }}</dd>
            <dt>Guests</dt><dd>{{ r.guestCount }}</dd>
            <dt>Total</dt><dd><strong>{{ r.totalAmount | currency: 'INR' : 'symbol' : '1.0-2' }}</strong></dd>
          </dl>
        </section>

        <section class="panel panel-flush">
          <div class="panel-head"><h2>Housekeeping for this stay</h2></div>
          @if (tasks().length === 0) {
            <p class="empty">No cleaning task is linked to this reservation yet. A checkout cleaning task is created at check-out.</p>
          } @else {
            <table class="data-table">
              <thead><tr><th>Task</th><th>Date</th><th>Assigned</th><th>Status</th></tr></thead>
              <tbody>
                @for (t of tasks(); track t.taskId) {
                  <tr>
                    <td>{{ label(t.taskType) }}</td>
                    <td>{{ t.taskDate | date: 'd MMM y' }}</td>
                    <td>{{ t.assignedTo || 'Unassigned' }}</td>
                    <td><app-status-chip [value]="t.taskStatus" /></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      </div>
    }
  `,
})
export class ReservationDetail {
  private readonly svc = inject(ReservationService);
  private readonly taskSvc = inject(HousekeepingService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly label = label;
  protected readonly today = todayIso();
  protected readonly res = signal<Reservation | null>(null);
  protected readonly tasks = signal<HousekeepingTask[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  private load(): void {
    this.svc.get(this.id).subscribe({
      next: (r) => {
        this.res.set(r);
        this.taskSvc.list({ reservationId: this.id }).subscribe((t) => this.tasks.set(t));
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
  }

  protected checkIn(r: Reservation): void {
    this.svc.checkIn(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.guestName} checked in to room ${r.roomNumber}`);
        this.load();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected async checkOut(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Check out ${r.guestName}?`,
      message: `Room ${r.roomNumber} will be marked Cleaning and a checkout cleaning task will be created.`,
      confirmLabel: 'Check out',
    });
    if (!ok) return;
    this.svc.checkOut(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.guestName} checked out. Room ${r.roomNumber} is now being cleaned`);
        this.load();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected async cancel(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Cancel ${r.reservationNumber}?`,
      message: `Room ${r.roomNumber} will be released for ${r.checkInDate} to ${r.checkOutDate}. The record is kept as Cancelled.`,
      confirmLabel: 'Cancel reservation',
      danger: true,
    });
    if (!ok) return;
    this.svc.cancel(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.reservationNumber} cancelled`);
        this.load();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected async remove(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ${r.reservationNumber}?`,
      message: 'This removes the cancelled booking permanently.',
      confirmLabel: 'Delete reservation',
      danger: true,
    });
    if (!ok) return;
    this.svc.remove(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.reservationNumber} deleted`);
        void this.router.navigate(['/reservations']);
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
