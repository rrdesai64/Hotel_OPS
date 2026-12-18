import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { ListState } from '../../core/list-state';
import { BOOKING_STATUSES, Reservation, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { ReservationService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-reservation-list',
  imports: [RouterLink, CurrencyPipe, DatePipe, PageHeader, StatusChip],
  template: `
    <app-page-header title="Reservations" subtitle="Bookings, arrivals and departures.">
      <a class="btn btn-primary" routerLink="/reservations/new">New reservation</a>
    </app-page-header>

    <div class="toolbar">
      <label class="visually-hidden" for="q">Search reservations</label>
      <input id="q" class="form-control" type="search" maxlength="100" placeholder="Search number, guest or room"
             [value]="q()" (input)="q.set($any($event.target).value); list.reloadSoon()" />
      <label class="visually-hidden" for="status">Status</label>
      <select id="status" class="form-select" (change)="status.set($any($event.target).value); list.reload()">
        <option value="">Any status</option>
        @for (s of statuses; track s) { <option [value]="s">{{ label(s) }}</option> }
      </select>
      <span class="result-count" aria-live="polite">{{ list.items().length }} reservation(s)</span>
    </div>

    @if (list.error(); as message) {
      <div class="alert-inline" role="alert">{{ message }}
        <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="list.reload()">Try again</button>
      </div>
    }

    <div class="panel panel-flush table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Reservation</th><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th class="num">Nights</th><th>Status</th><th class="num">Total</th><th></th></tr>
        </thead>
        <tbody>
          @for (r of list.items(); track r.reservationId) {
            <tr>
              <td><a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.reservationNumber }}</a></td>
              <td><a [routerLink]="['/guests', r.guestId]">{{ r.guestName }}</a></td>
              <td>{{ r.roomNumber }} <span class="muted">{{ r.typeName }}</span></td>
              <td>{{ r.checkInDate | date: 'd MMM y' }}</td>
              <td>{{ r.checkOutDate | date: 'd MMM y' }}</td>
              <td class="num">{{ r.nights }}</td>
              <td><app-status-chip [value]="r.bookingStatus" /></td>
              <td class="num">{{ r.totalAmount | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
              <td class="actions">
                @if (r.bookingStatus === 'CONFIRMED' || r.bookingStatus === 'CHECKED_IN') {
                  <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/reservations', r.reservationId, 'edit']">Edit</a>
                }
                @if (r.bookingStatus === 'CONFIRMED') {
                  <button type="button" class="btn btn-sm btn-outline-danger" (click)="cancel(r)">Cancel</button>
                }
                @if (r.bookingStatus === 'CANCELLED') {
                  <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(r)">Delete</button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (list.loaded() && list.items().length === 0) {
        <div class="empty">No reservations match these filters.
          <div><a class="btn btn-primary btn-sm" routerLink="/reservations/new">New reservation</a></div>
        </div>
      }
    </div>
  `,
})
export class ReservationList {
  private readonly svc = inject(ReservationService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statuses = BOOKING_STATUSES;
  protected readonly label = label;
  protected readonly q = signal('');
  protected readonly status = signal('');
  protected readonly list = new ListState<Reservation>(() => this.svc.list({ q: this.q(), status: this.status() }));

  constructor() {
    this.list.reload();
  }

  protected async cancel(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Cancel ${r.reservationNumber}?`,
      message: `${r.guestName}’s booking for room ${r.roomNumber} will be released. The record is kept as Cancelled.`,
      confirmLabel: 'Cancel reservation',
      danger: true,
    });
    if (!ok) return;
    this.svc.cancel(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.reservationNumber} cancelled`);
        this.list.reload();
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
        this.list.reload();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
