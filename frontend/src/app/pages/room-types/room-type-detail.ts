import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { Room, RoomType } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { RoomService, RoomTypeService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-room-type-detail',
  imports: [RouterLink, CurrencyPipe, PageHeader, StatusChip],
  template: `
    @if (error(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
    @if (type(); as t) {
      <app-page-header [title]="t.typeName" back="/room-types" backLabel="room types">
        <a class="btn btn-outline-secondary" [routerLink]="['/room-types', t.roomTypeId, 'edit']">Edit</a>
        @if (t.roomCount === 0) {
          <button type="button" class="btn btn-outline-danger" (click)="remove(t)">Delete</button>
        }
      </app-page-header>

      <div class="detail-grid">
        <section class="panel">
          <h2>Details</h2>
          <dl class="kv">
            <dt>Description</dt><dd>{{ t.description || 'No description' }}</dd>
            <dt>Rate per night</dt><dd class="num" style="text-align:left">{{ t.baseRate | currency: 'INR' : 'symbol' : '1.0-2' }}</dd>
            <dt>Maximum guests</dt><dd>{{ t.maxOccupancy }}</dd>
            <dt>Rooms of this type</dt><dd>{{ t.roomCount }}</dd>
          </dl>
        </section>

        <section class="panel panel-flush">
          <div class="panel-head"><h2>Rooms</h2><a [routerLink]="['/rooms/new']" [queryParams]="{ roomTypeId: t.roomTypeId }">Add a room</a></div>
          @if (rooms().length === 0) {
            <p class="empty">No rooms use this type yet.</p>
          } @else {
            <table class="data-table">
              <thead><tr><th>Room</th><th>Floor</th><th>Status</th></tr></thead>
              <tbody>
                @for (r of rooms(); track r.roomId) {
                  <tr>
                    <td><a class="row-link" [routerLink]="['/rooms', r.roomId]">{{ r.roomNumber }}</a></td>
                    <td>{{ r.floor }}</td>
                    <td><app-status-chip [value]="r.roomStatus" />@if (!r.active) { <span class="muted ms-2">Inactive</span> }</td>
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
export class RoomTypeDetail {
  private readonly types = inject(RoomTypeService);
  private readonly roomSvc = inject(RoomService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly type = signal<RoomType | null>(null);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    this.types.get(id).subscribe({
      next: (t) => {
        this.type.set(t);
        this.roomSvc.list({ roomTypeId: id }).subscribe((r) => this.rooms.set(r));
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
  }

  protected async remove(t: RoomType): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete this room type?',
      message: `“${t.typeName}” will be removed permanently.`,
      confirmLabel: 'Delete room type',
      danger: true,
    });
    if (!ok) return;
    this.types.remove(t.roomTypeId).subscribe({
      next: () => {
        this.toast.success(`Room type “${t.typeName}” deleted`);
        void this.router.navigate(['/room-types']);
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
