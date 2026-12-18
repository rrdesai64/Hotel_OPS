import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { Guest, Reservation, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { GuestService, ReservationService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-guest-detail',
  imports: [RouterLink, CurrencyPipe, DatePipe, PageHeader, StatusChip],
  template: `
    @if (error(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
    @if (guest(); as g) {
      <app-page-header [title]="g.fullName" [subtitle]="'Guest ' + g.guestCode" back="/guests" backLabel="guests">
        <a class="btn btn-primary" routerLink="/reservations/new" [queryParams]="{ guestId: g.guestId }">New reservation</a>
        <a class="btn btn-outline-secondary" [routerLink]="['/guests', g.guestId, 'edit']">Edit</a>
        <button type="button" class="btn btn-outline-danger" (click)="remove(g)">Delete</button>
      </app-page-header>

      <div class="detail-grid">
        <section class="panel">
          <h2>Profile</h2>
          <dl class="kv">
            <dt>Phone</dt><dd>{{ g.phone }}</dd>
            <dt>Email</dt><dd>{{ g.email || 'Not provided' }}</dd>
            <dt>Address</dt><dd>{{ g.address || 'Not provided' }}</dd>
            <dt>Identity document</dt><dd>{{ label(g.identityType) }}: {{ g.identityReference }}</dd>
          </dl>
        </section>

        <section class="panel panel-flush">
          <div class="panel-head"><h2>Reservations</h2></div>
          @if (reservations().length === 0) {
            <p class="empty">No reservations for this guest yet.</p>
          } @else {
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Reservation</th><th>Room</th><th>Stay</th><th>Status</th><th class="num">Total</th></tr></thead>
                <tbody>
                  @for (r of reservations(); track r.reservationId) {
                    <tr>
                      <td><a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.reservationNumber }}</a></td>
                      <td>{{ r.roomNumber }}</td>
                      <td>{{ r.checkInDate | date: 'd MMM' }} to {{ r.checkOutDate | date: 'd MMM y' }}</td>
                      <td><app-status-chip [value]="r.bookingStatus" /></td>
                      <td class="num">{{ r.totalAmount | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      </div>
    }
  `,
})
export class GuestDetail {
  private readonly guests = inject(GuestService);
  private readonly reservationSvc = inject(ReservationService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly label = label;
  protected readonly guest = signal<Guest | null>(null);
  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    this.guests.get(id).subscribe({
      next: (g) => {
        this.guest.set(g);
        this.reservationSvc.list({ guestId: id }).subscribe((r) => this.reservations.set(r));
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
  }

  protected async remove(g: Guest): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ${g.fullName}?`,
      message: 'Guests with reservations on record cannot be deleted.',
      confirmLabel: 'Delete guest',
      danger: true,
    });
    if (!ok) return;
    this.guests.remove(g.guestId).subscribe({
      next: () => {
        this.toast.success(`${g.fullName} deleted`);
        void this.router.navigate(['/guests']);
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
