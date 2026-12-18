import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api';
import { BoardRoom, Dashboard, Reservation, label } from '../core/models';
import { ToastService } from '../core/notify';
import { DashboardService, ReservationService } from '../core/services';
import { PageHeader } from '../ui/page-header';
import { StatusChip } from '../ui/status-chip';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, CurrencyPipe, StatusChip, PageHeader],
  template: `
    <app-page-header
      title="Dashboard"
      [subtitle]="data() ? ((data()!.today | date: 'EEEE, d MMMM y') ?? '') : 'Loading today’s figures'"
    >
      <a class="btn btn-primary" routerLink="/reservations/new">New reservation</a>
    </app-page-header>

    @if (error(); as message) {
      <div class="alert-inline" role="alert">
        {{ message }} <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="load()">Try again</button>
      </div>
    }

    @if (data(); as d) {
      <section class="stat-strip" aria-label="Summary">
        <div class="stat">
          <div class="value">{{ d.occupancyPercent }}%</div>
          <div class="name">Occupancy</div>
        </div>
        <div class="stat">
          <div class="value">{{ d.occupiedRooms }}<span class="muted fs-6"> / {{ d.totalRooms }}</span></div>
          <div class="name">Rooms occupied</div>
        </div>
        <div class="stat">
          <div class="value">{{ d.readyRooms }}</div>
          <div class="name">Ready to sell</div>
        </div>
        <div class="stat">
          <div class="value">{{ d.cleaningRooms }}</div>
          <div class="name">Being cleaned</div>
        </div>
        <div class="stat">
          <div class="value">{{ d.outOfServiceRooms }}</div>
          <div class="name">Out of service</div>
        </div>
        <div class="stat">
          <div class="value">{{ d.pendingTasks + d.inProgressTasks }}</div>
          <div class="name">Open cleaning tasks</div>
        </div>
        <div class="stat" [class.warn]="d.overdueTasks > 0">
          <div class="value">{{ d.overdueTasks }}</div>
          <div class="name">Overdue tasks</div>
        </div>
      </section>

      <section class="panel" aria-labelledby="board-h">
        <div class="panel-head" style="padding: 0 0 8px">
          <h2 id="board-h">Room board</h2>
          <a routerLink="/housekeeping">Housekeeping</a>
        </div>
        <p class="legend">
          <span class="status-ready"><i></i>Ready</span>
          <span class="status-occupied"><i></i>Occupied</span>
          <span class="status-cleaning"><i></i>Cleaning</span>
          <span class="status-out-of-service"><i></i>Out of service</span>
        </p>
        <div class="board">
          @for (f of floors(); track f.floor) {
            <div class="floor-row">
              <div class="floor-name">Floor {{ f.floor }}</div>
              <div class="tiles">
                @for (r of f.rooms; track r.roomId) {
                  <a class="tile" [class]="'status-' + slug(r.roomStatus)" [routerLink]="['/rooms', r.roomId]">
                    <div class="no">{{ r.roomNumber }}</div>
                    <div class="meta">{{ r.typeName }}</div>
                    <div class="state">{{ label(r.roomStatus) }}</div>
                    @if (r.occupant) {
                      <div class="meta">{{ r.occupant }}, until {{ r.checkOutDate | date: 'd MMM' }}</div>
                    }
                  </a>
                }
              </div>
            </div>
          }
        </div>
      </section>

      <div class="dash-grid">
        <section class="panel" aria-labelledby="arr-h">
          <h2 id="arr-h">Arriving today ({{ d.arrivalsToday.length }})</h2>
          @if (d.arrivalsToday.length === 0) {
            <p class="mini-empty">No arrivals left for today.</p>
          } @else {
            <ul class="mini-list">
              @for (r of d.arrivalsToday; track r.reservationId) {
                <li>
                  <div>
                    <a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.guestName }}</a>
                    <div class="sub">Room {{ r.roomNumber }}, {{ r.typeName }}, {{ r.nights }} night(s)</div>
                  </div>
                  <button type="button" class="btn btn-sm btn-primary" (click)="checkIn(r)">Check in</button>
                </li>
              }
            </ul>
          }
        </section>

        <section class="panel" aria-labelledby="dep-h">
          <h2 id="dep-h">Leaving today ({{ d.departuresToday.length }})</h2>
          @if (d.departuresToday.length === 0) {
            <p class="mini-empty">No departures due today.</p>
          } @else {
            <ul class="mini-list">
              @for (r of d.departuresToday; track r.reservationId) {
                <li>
                  <div>
                    <a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.guestName }}</a>
                    <div class="sub">Room {{ r.roomNumber }}, {{ r.totalAmount | currency: 'INR' : 'symbol' : '1.0-2' }}</div>
                  </div>
                  <button type="button" class="btn btn-sm btn-primary" (click)="checkOut(r)">Check out</button>
                </li>
              }
            </ul>
          }
        </section>

        <section class="panel" aria-labelledby="cl-h">
          <h2 id="cl-h">Rooms requiring cleaning ({{ d.roomsRequiringCleaning.length }})</h2>
          @if (d.roomsRequiringCleaning.length === 0) {
            <p class="mini-empty">Every active room is clean.</p>
          } @else {
            <ul class="mini-list">
              @for (c of d.roomsRequiringCleaning; track c.roomId) {
                <li>
                  <div>
                    <a class="row-link" [routerLink]="['/rooms', c.roomId]">Room {{ c.roomNumber }}</a>
                    <div class="sub">
                      Floor {{ c.floor }}, {{ c.typeName }}, {{ c.openTasks }} open task(s)
                    </div>
                  </div>
                  @if (c.assignedTo) {
                    <span class="muted">{{ c.assignedTo }}</span>
                  } @else {
                    <span class="chip chip-overdue"><i></i>Unassigned</span>
                  }
                </li>
              }
            </ul>
          }
        </section>

        <section class="panel" aria-labelledby="del-h">
          <h2 id="del-h">Delayed ({{ d.delayedReservations.length }})</h2>
          @if (d.delayedReservations.length === 0) {
            <p class="mini-empty">Nothing is running late.</p>
          } @else {
            <ul class="mini-list">
              @for (r of d.delayedReservations; track r.reservationId) {
                <li>
                  <div>
                    <a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.guestName }}</a>
                    <div class="sub">
                      Room {{ r.roomNumber }}:
                      @if (r.bookingStatus === 'CHECKED_IN') {
                        due out {{ r.checkOutDate | date: 'd MMM' }}
                      } @else {
                        arrival was {{ r.checkInDate | date: 'd MMM' }}
                      }
                    </div>
                  </div>
                  <app-status-chip [value]="r.bookingStatus" />
                </li>
              }
            </ul>
          }
        </section>

        <section class="panel" aria-labelledby="up-h" style="grid-column: 1 / -1">
          <h2 id="up-h">Arriving in the next 7 days ({{ d.upcomingArrivals.length }})</h2>
          @if (d.upcomingArrivals.length === 0) {
            <p class="mini-empty">No upcoming arrivals.</p>
          } @else {
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Reservation</th><th>Guest</th><th>Room</th><th>Arrives</th><th>Leaves</th><th class="num">Total</th></tr>
                </thead>
                <tbody>
                  @for (r of d.upcomingArrivals; track r.reservationId) {
                    <tr>
                      <td><a class="row-link" [routerLink]="['/reservations', r.reservationId]">{{ r.reservationNumber }}</a></td>
                      <td>{{ r.guestName }}</td>
                      <td>{{ r.roomNumber }} ({{ r.typeName }})</td>
                      <td>{{ r.checkInDate | date: 'EEE d MMM' }}</td>
                      <td>{{ r.checkOutDate | date: 'EEE d MMM' }}</td>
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
export class DashboardPage {
  private readonly dashboard = inject(DashboardService);
  private readonly reservations = inject(ReservationService);
  private readonly toast = inject(ToastService);

  protected readonly data = signal<Dashboard | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly label = label;
  protected readonly slug = (v: string) => v.toLowerCase().replace(/_/g, '-');

  protected readonly floors = computed(() => {
    const rooms = this.data()?.roomBoard ?? [];
    const byFloor = new Map<number, BoardRoom[]>();
    for (const room of rooms) {
      byFloor.set(room.floor, [...(byFloor.get(room.floor) ?? []), room]);
    }
    return [...byFloor.entries()].sort((a, b) => a[0] - b[0]).map(([floor, list]) => ({ floor, rooms: list }));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.error.set(null);
    this.dashboard.summary().subscribe({
      next: (d) => this.data.set(d),
      error: (e: ApiError) => this.error.set(e.message),
    });
  }

  protected checkIn(r: Reservation): void {
    this.reservations.checkIn(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.guestName} checked in to room ${r.roomNumber}`);
        this.load();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected checkOut(r: Reservation): void {
    this.reservations.checkOut(r.reservationId).subscribe({
      next: () => {
        this.toast.success(`${r.guestName} checked out. Room ${r.roomNumber} is now being cleaned`);
        this.load();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
