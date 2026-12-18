import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { ListState } from '../../core/list-state';
import { Guest, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { GuestService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';

@Component({
  selector: 'app-guest-list',
  imports: [RouterLink, PageHeader],
  template: `
    <app-page-header title="Guests" subtitle="Register guests and find a profile by name, code, phone, email or ID.">
      <a class="btn btn-primary" routerLink="/guests/new">Register guest</a>
    </app-page-header>

    <div class="toolbar">
      <label class="visually-hidden" for="q">Search guests</label>
      <input id="q" class="form-control" type="search" maxlength="100" placeholder="Search name, code, phone, email or ID"
             style="max-width: 380px" [value]="q()" (input)="q.set($any($event.target).value); list.reloadSoon()" />
      <span class="result-count" aria-live="polite">{{ list.items().length }} guest(s)</span>
    </div>

    @if (list.error(); as message) {
      <div class="alert-inline" role="alert">{{ message }}
        <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="list.reload()">Try again</button>
      </div>
    }

    <div class="panel panel-flush table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Code</th><th>Name</th><th>Phone</th><th>Email</th><th>Identity</th><th></th></tr>
        </thead>
        <tbody>
          @for (g of list.items(); track g.guestId) {
            <tr>
              <td class="num" style="text-align:left">{{ g.guestCode }}</td>
              <td><a class="row-link" [routerLink]="['/guests', g.guestId]">{{ g.fullName }}</a></td>
              <td>{{ g.phone }}</td>
              <td class="muted">{{ g.email }}</td>
              <td>{{ label(g.identityType) }}: {{ g.identityReference }}</td>
              <td class="actions">
                <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/reservations/new']" [queryParams]="{ guestId: g.guestId }">Book</a>
                <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/guests', g.guestId, 'edit']">Edit</a>
                <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(g)">Delete</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (list.loaded() && list.items().length === 0) {
        <div class="empty">
          @if (q()) { No guests match “{{ q() }}”. } @else { No guests registered yet. }
          <div><a class="btn btn-primary btn-sm" routerLink="/guests/new">Register guest</a></div>
        </div>
      }
    </div>
  `,
})
export class GuestList {
  private readonly svc = inject(GuestService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly label = label;
  protected readonly q = signal('');
  protected readonly list = new ListState<Guest>(() => this.svc.list({ q: this.q() }));

  constructor() {
    this.list.reload();
  }

  protected async remove(guest: Guest): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ${guest.fullName}?`,
      message: 'Guests with reservations on record cannot be deleted.',
      confirmLabel: 'Delete guest',
      danger: true,
    });
    if (!ok) return;
    this.svc.remove(guest.guestId).subscribe({
      next: () => {
        this.toast.success(`${guest.fullName} deleted`);
        this.list.reload();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }
}
