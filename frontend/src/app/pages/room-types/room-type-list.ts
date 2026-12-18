import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { ListState } from '../../core/list-state';
import { RoomType } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { RoomTypeService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';

@Component({
  selector: 'app-room-type-list',
  imports: [RouterLink, CurrencyPipe, PageHeader],
  template: `
    <app-page-header title="Room types" subtitle="Categories that set the nightly rate and the guest limit.">
      <a class="btn btn-primary" routerLink="/room-types/new">Add room type</a>
    </app-page-header>

    <div class="toolbar">
      <label class="visually-hidden" for="q">Search room types</label>
      <input id="q" class="form-control" type="search" maxlength="100" placeholder="Search by name or description"
             [value]="q()" (input)="onSearch($any($event.target).value)" />
      <span class="result-count" aria-live="polite">{{ list.items().length }} room type(s)</span>
    </div>

    @if (list.error(); as message) {
      <div class="alert-inline" role="alert">{{ message }}
        <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="list.reload()">Try again</button>
      </div>
    }

    <div class="panel panel-flush table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Name</th><th>Description</th><th class="num">Rate per night</th><th class="num">Max guests</th><th class="num">Rooms</th><th></th></tr>
        </thead>
        <tbody>
          @for (t of list.items(); track t.roomTypeId) {
            <tr>
              <td><a class="row-link" [routerLink]="['/room-types', t.roomTypeId]">{{ t.typeName }}</a></td>
              <td class="muted">{{ t.description }}</td>
              <td class="num">{{ t.baseRate | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
              <td class="num">{{ t.maxOccupancy }}</td>
              <td class="num">{{ t.roomCount }}</td>
              <td class="actions">
                <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/room-types', t.roomTypeId, 'edit']">Edit</a>
                @if (t.roomCount === 0) {
                  <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(t)">Delete</button>
                } @else {
                  <span class="muted ms-2" title="Move or remove its rooms first">In use</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (list.loaded() && list.items().length === 0) {
        <div class="empty">
          @if (q()) { No room types match “{{ q() }}”. } @else { No room types yet. }
          <div><a class="btn btn-primary btn-sm" routerLink="/room-types/new">Add room type</a></div>
        </div>
      }
    </div>
  `,
})
export class RoomTypeList {
  private readonly svc = inject(RoomTypeService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly q = signal('');
  protected readonly list = new ListState<RoomType>(() => this.svc.list({ q: this.q() }));

  constructor() {
    this.list.reload();
  }

  protected onSearch(value: string): void {
    this.q.set(value);
    this.list.reloadSoon();
  }

  protected async remove(type: RoomType): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete this room type?',
      message: `“${type.typeName}” will be removed permanently.`,
      confirmLabel: 'Delete room type',
      danger: true,
    });
    if (!ok) return;
    this.svc.remove(type.roomTypeId).subscribe({
      next: () => {
        this.toast.success(`Room type “${type.typeName}” deleted`);
        this.list.reload();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
