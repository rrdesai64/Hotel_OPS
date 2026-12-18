import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard - Hotel Ops',
    loadComponent: () => import('./pages/dashboard').then((m) => m.DashboardPage),
  },

  {
    path: 'reservations',
    title: 'Reservations - Hotel Ops',
    loadComponent: () => import('./pages/reservations/reservation-list').then((m) => m.ReservationList),
  },
  {
    path: 'reservations/new',
    title: 'New reservation - Hotel Ops',
    loadComponent: () => import('./pages/reservations/reservation-form').then((m) => m.ReservationForm),
  },
  {
    path: 'reservations/:id/edit',
    title: 'Edit reservation - Hotel Ops',
    loadComponent: () => import('./pages/reservations/reservation-form').then((m) => m.ReservationForm),
  },
  {
    path: 'reservations/:id',
    title: 'Reservation - Hotel Ops',
    loadComponent: () => import('./pages/reservations/reservation-detail').then((m) => m.ReservationDetail),
  },

  {
    path: 'guests',
    title: 'Guests - Hotel Ops',
    loadComponent: () => import('./pages/guests/guest-list').then((m) => m.GuestList),
  },
  {
    path: 'guests/new',
    title: 'New guest - Hotel Ops',
    loadComponent: () => import('./pages/guests/guest-form').then((m) => m.GuestForm),
  },
  {
    path: 'guests/:id/edit',
    title: 'Edit guest - Hotel Ops',
    loadComponent: () => import('./pages/guests/guest-form').then((m) => m.GuestForm),
  },
  {
    path: 'guests/:id',
    title: 'Guest - Hotel Ops',
    loadComponent: () => import('./pages/guests/guest-detail').then((m) => m.GuestDetail),
  },

  {
    path: 'housekeeping',
    title: 'Housekeeping - Hotel Ops',
    loadComponent: () => import('./pages/housekeeping/housekeeping-board').then((m) => m.HousekeepingBoard),
  },
  {
    path: 'housekeeping/new',
    title: 'New task - Hotel Ops',
    loadComponent: () => import('./pages/housekeeping/task-form').then((m) => m.TaskForm),
  },
  {
    path: 'housekeeping/:id/edit',
    title: 'Edit task - Hotel Ops',
    loadComponent: () => import('./pages/housekeeping/task-form').then((m) => m.TaskForm),
  },

  {
    path: 'rooms',
    title: 'Rooms - Hotel Ops',
    loadComponent: () => import('./pages/rooms/room-list').then((m) => m.RoomList),
  },
  {
    path: 'rooms/new',
    title: 'New room - Hotel Ops',
    loadComponent: () => import('./pages/rooms/room-form').then((m) => m.RoomForm),
  },
  {
    path: 'rooms/:id/edit',
    title: 'Edit room - Hotel Ops',
    loadComponent: () => import('./pages/rooms/room-form').then((m) => m.RoomForm),
  },
  {
    path: 'rooms/:id',
    title: 'Room - Hotel Ops',
    loadComponent: () => import('./pages/rooms/room-detail').then((m) => m.RoomDetail),
  },

  {
    path: 'room-types',
    title: 'Room types - Hotel Ops',
    loadComponent: () => import('./pages/room-types/room-type-list').then((m) => m.RoomTypeList),
  },
  {
    path: 'room-types/new',
    title: 'New room type - Hotel Ops',
    loadComponent: () => import('./pages/room-types/room-type-form').then((m) => m.RoomTypeForm),
  },
  {
    path: 'room-types/:id/edit',
    title: 'Edit room type - Hotel Ops',
    loadComponent: () => import('./pages/room-types/room-type-form').then((m) => m.RoomTypeForm),
  },
  {
    path: 'room-types/:id',
    title: 'Room type - Hotel Ops',
    loadComponent: () => import('./pages/room-types/room-type-detail').then((m) => m.RoomTypeDetail),
  },

  {
    path: '**',
    title: 'Not found - Hotel Ops',
    loadComponent: () => import('./pages/not-found').then((m) => m.NotFound),
  },
];
