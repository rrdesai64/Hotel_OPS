import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from './api';
import {
  Dashboard,
  Guest,
  GuestRequest,
  HousekeepingTask,
  Reservation,
  ReservationRequest,
  Room,
  RoomRequest,
  RoomType,
  RoomTypeRequest,
  TaskRequest,
} from './models';
import { ResourceService } from './resource.service';

@Injectable({ providedIn: 'root' })
export class RoomTypeService extends ResourceService<RoomTypeRequest, RoomType> {
  constructor() {
    super('/room-types');
  }
}

@Injectable({ providedIn: 'root' })
export class RoomService extends ResourceService<RoomRequest, Room> {
  constructor() {
    super('/rooms');
  }

  /** Rooms free for every night in [from, to), calculated by the server from overlapping reservations. */
  availability(
    from: string,
    to: string,
    options: { roomTypeId?: number | null; guests?: number | null; excludeReservationId?: number | null } = {},
  ): Observable<Room[]> {
    return this.api.get<Room[]>('/rooms/availability', { from, to, ...options });
  }
}

@Injectable({ providedIn: 'root' })
export class GuestService extends ResourceService<GuestRequest, Guest> {
  constructor() {
    super('/guests');
  }
}

@Injectable({ providedIn: 'root' })
export class ReservationService extends ResourceService<ReservationRequest, Reservation> {
  constructor() {
    super('/reservations');
  }

  checkIn(id: number): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/check-in`);
  }

  checkOut(id: number): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/check-out`);
  }

  cancel(id: number): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/cancel`);
  }
}

@Injectable({ providedIn: 'root' })
export class HousekeepingService extends ResourceService<TaskRequest, HousekeepingTask> {
  constructor() {
    super('/housekeeping-tasks');
  }

  start(id: number): Observable<HousekeepingTask> {
    return this.api.post<HousekeepingTask>(`/housekeeping-tasks/${id}/start`);
  }

  complete(id: number): Observable<HousekeepingTask> {
    return this.api.post<HousekeepingTask>(`/housekeeping-tasks/${id}/complete`);
  }
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly api = inject(ApiClient);

  summary(): Observable<Dashboard> {
    return this.api.get<Dashboard>('/dashboard');
  }
}
