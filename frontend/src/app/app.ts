import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiClient } from './core/api';
import { ConfirmDialog } from './ui/confirm-dialog';
import { ToastHost } from './ui/toast-host';

interface NavGroup {
  heading: string;
  items: { path: string; text: string }[];
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmDialog, ToastHost],
  templateUrl: './app.html',
})
export class App {
  protected readonly api = inject(ApiClient);
  protected readonly menuOpen = signal(false);

  protected readonly nav: NavGroup[] = [
    { heading: 'Overview', items: [{ path: '/dashboard', text: 'Dashboard' }] },
    {
      heading: 'Front desk',
      items: [
        { path: '/reservations', text: 'Reservations' },
        { path: '/guests', text: 'Guests' },
      ],
    },
    { heading: 'Housekeeping', items: [{ path: '/housekeeping', text: 'Tasks and room status' }] },
    {
      heading: 'Inventory',
      items: [
        { path: '/rooms', text: 'Rooms' },
        { path: '/room-types', text: 'Room types' },
      ],
    },
  ];
}
