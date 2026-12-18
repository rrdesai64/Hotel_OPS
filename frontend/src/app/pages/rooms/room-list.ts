import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { ListState } from '../../core/list-state';
import { ROOM_STATUSES, Room, RoomType, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { RoomService, RoomTypeService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

@Component({
  selector: 'app-room-list',
  imports: [RouterLink, CurrencyPipe, PageHeader, StatusChip],
  template: `
    <app-page-header title="Rooms" subtitle="Every room in the hotel and its current status.">
      <a class="btn btn-primary" routerLink="/rooms/new">Add room</a>
    </app-page-header>

    <div class="toolbar">
      <label class="visually-hidden" for="q">Search rooms</label>
      <input id="q" class="form-control" type="search" maxlength="100" placeholder="Search by room number or type"
             [value]="q()" (input)="q.set($any($event.target).value); list.reloadSoon()" />
      <label class="visually-hidden" for="status">Status</label>
      <select id="status" class="form-select" (change)="status.set($any($event.target).value); list.reload()">
        <option value="">Any status</option>
        @for (s of statuses; track s) { <option [value]="s">{{ label(s) }}</option> }
      </select>
      <label class="visually-hidden" for="type">Room type</label>
      <select id="type" class="form-select" (change)="typeId.set($any($event.target).value); list.reload()">
        <option value="">Any type</option>
        @for (t of types(); track t.roomTypeId) { <option [value]="t.roomTypeId">{{ t.typeName }}</option> }
      </select>
      <label class="visually-hidden" for="active">Availability for use</label>
      <select id="active" class="form-select" (change)="active.set($any($event.target).value); list.reload()">
        <option value="">Active and inactive</option>
        <option value="true">Active only</option>
        <option value="false">Inactive only</option>
      </select>
      <span class="result-count" aria-live="polite">{{ list.items().length }} room(s)</span>
    </div>

    @if (list.error(); as message) {
      <div class="alert-inline" role="alert">{{ message }}
        <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="list.reload()">Try again</button>
      </div>
    }

    <div class="panel panel-flush table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Room</th><th class="num">Floor</th><th>Type</th><th class="num">Rate per night</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          @for (r of list.items(); track r.roomId) {
            <tr>
              <td><a class="row-link" [routerLink]="['/rooms', r.roomId]">{{ r.roomNumber }}</a></td>
              <td class="num">{{ r.floor }}</td>
              <td>{{ r.typeName }}</td>
              <td class="num">{{ r.baseRate | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
              <td>
                <app-status-chip [value]="r.roomStatus" />
                @if (!r.active) { <span class="chip status-cancelled ms-1"><i></i>Inactive</span> }
              </td>
              <td class="actions">
                <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/rooms', r.roomId, 'edit']">Edit</a>
                <button type="button" class="btn btn-sm btn-outline-secondary" (click)="toggleActive(r)">
                  {{ r.active ? 'Deactivate' : 'Reactivate' }}
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(r)">Delete</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (list.loaded() && list.items().length === 0) {
        <div class="empty">No rooms match these filters.</div>
      }
    </div>
  `,
})
export class RoomList {
  private readonly svc = inject(RoomService);
  private readonly typeSvc = inject(RoomTypeService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly statuses = ROOM_STATUSES;
  protected readonly label = label;
  protected readonly q = signal('');
  protected readonly status = signal('');
  protected readonly typeId = signal('');
  protected readonly active = signal('');
  protected readonly types = signal<RoomType[]>([]);

  protected readonly list = new ListState<Room>(() =>
    this.svc.list({
      q: this.q(),
      status: this.status(),
      roomTypeId: this.typeId(),
      active: this.active(),
    }),
  );

  constructor() {
    this.typeSvc.list().subscribe((t) => this.types.set(t));
    this.list.reload();
  }

  protected toggleActive(room: Room): void {
    const nowActive = !room.active;
    this.svc
      .update(room.roomId, {
        roomNumber: room.roomNumber,
        floor: room.floor,
        roomTypeId: room.roomTypeId,
        roomStatus: null,
        active: nowActive,
      })
      .subscribe({
        next: () => {
          this.toast.success(`Room ${room.roomNumber} ${nowActive ? 'reactivated' : 'deactivated'}`);
          this.list.reload();
        },
        error: (e: ApiError) => this.toast.error(e.message),
      });
  }

  protected async remove(room: Room): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete room ${room.roomNumber}?`,
      message: 'Only rooms with no reservation or housekeeping history can be deleted. Otherwise deactivate the room.',
      confirmLabel: 'Delete room',
      danger: true,
    });
    if (!ok) return;
    this.svc.remove(room.roomId).subscribe({
      next: () => {
        this.toast.success(`Room ${room.roomNumber} deleted`);
        this.list.reload();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
