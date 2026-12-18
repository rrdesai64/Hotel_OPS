import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { HousekeepingTask, Reservation, Room, label } from '../../core/models';
import { HousekeepingService, ReservationService, RoomService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-room-detail',
  imports: [RouterLink, CurrencyPipe, DatePipe, PageHeader, StatusChip],
  template: `
    @if (error(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
    @if (room(); as r) {
      <app-page-header [title]="'Room ' + r.roomNumber" back="/rooms" backLabel="rooms">
        <a class="btn btn-primary" routerLink="/reservations/new" [queryParams]="{ roomId: r.roomId }">New reservation</a>
        <a class="btn btn-outline-secondary" routerLink="/housekeeping/new" [queryParams]="{ roomId: r.roomId }">Add cleaning task</a>
        <a class="btn btn-outline-secondary" [routerLink]="['/rooms', r.roomId, 'edit']">Edit</a>
      </app-page-header>

      <div class="detail-grid">
        <section class="panel">
          <h2>Details</h2>
          <dl class="kv">
            <dt>Status</dt><dd><app-status-chip [value]="r.roomStatus" />@if (!r.active) { <span class="chip status-cancelled ms-1"><i></i>Inactive</span> }</dd>
            <dt>Floor</dt><dd>{{ r.floor }}</dd>
            <dt>Room type</dt><dd><a [routerLink]="['/room-types', r.roomTypeId]">{{ r.typeName }}</a></dd>
            <dt>Rate per night</dt><dd>{{ r.baseRate | currency: 'INR' : 'symbol' : '1.0-2' }}</dd>
            <dt>Maximum guests</dt><dd>{{ r.maxOccupancy }}</dd>
          </dl>
        </section>

        <div>
          <section class="panel panel-flush">
            <div class="panel-head"><h2>Reservations</h2></div>
            @if (reservations().length === 0) {
              <p class="empty">No reservations for this room.</p>
            } @else {
              <table class="data-table">
                <thead><tr><th>Guest</th><th>Stay</th><th>Status</th></tr></thead>
                <tbody>
                  @for (x of reservations(); track x.reservationId) {
                    <tr>
                      <td><a class="row-link" [routerLink]="['/reservations', x.reservationId]">{{ x.guestName }}</a></td>
                      <td>{{ x.checkInDate | date: 'd MMM' }} to {{ x.checkOutDate | date: 'd MMM y' }}</td>
                      <td><app-status-chip [value]="x.bookingStatus" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>

          <section class="panel panel-flush mt-3">
            <div class="panel-head"><h2>Housekeeping</h2></div>
            @if (tasks().length === 0) {
              <p class="empty">No housekeeping tasks for this room.</p>
            } @else {
              <table class="data-table">
                <thead><tr><th>Task</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>
                  @for (t of tasks(); track t.taskId) {
                    <tr>
                      <td>{{ label(t.taskType) }}@if (t.assignedTo) { <span class="muted"> ({{ t.assignedTo }})</span> }</td>
                      <td>{{ t.taskDate | date: 'd MMM y' }}</td>
                      <td><app-status-chip [value]="t.taskStatus" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        </div>
      </div>
    }
  `,
})
export class RoomDetail {
  private readonly rooms = inject(RoomService);
  private readonly reservationSvc = inject(ReservationService);
  private readonly taskSvc = inject(HousekeepingService);

  protected readonly label = label;
  protected readonly room = signal<Room | null>(null);
  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly tasks = signal<HousekeepingTask[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    this.rooms.get(id).subscribe({
      next: (r) => {
        this.room.set(r);
        this.reservationSvc.list({ roomId: id }).subscribe((x) => this.reservations.set(x));
        this.taskSvc.list({ roomId: id }).subscribe((x) => this.tasks.set(x));
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
  }
}
