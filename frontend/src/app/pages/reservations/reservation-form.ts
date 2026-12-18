import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of, switchMap } from 'rxjs';
import { ApiError } from '../../core/api';
import { addDays, nightsBetween, todayIso } from '../../core/dates';
import { Guest, Reservation, ReservationRequest, Room, RoomType, label } from '../../core/models';
import { ToastService } from '../../core/notify';
import { GuestService, ReservationService, RoomService, RoomTypeService } from '../../core/services';
import { FieldError } from '../../ui/field-error';
import { applyServerErrors, formatId } from '../../ui/form-utils';
import { PageHeader } from '../../ui/page-header';
import { StatusChip } from '../../ui/status-chip';

interface PickedGuest {
  guestId: number;
  fullName: string;
  guestCode: string;
}

const afterCheckIn = (control: AbstractControl): ValidationErrors | null => {
  const checkIn = control.parent?.get('checkInDate')?.value as string | undefined;
  const checkOut = control.value as string;
  return checkIn && checkOut && checkOut <= checkIn ? { custom: 'Check-out must be after the check-in date' } : null;
};

@Component({
  selector: 'app-reservation-form',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, PageHeader, FieldError, StatusChip],
  template: `
    <app-page-header [title]="id === null ? 'New reservation' : 'Edit reservation'" back="/reservations" backLabel="reservations"
      [subtitle]="existing()?.reservationNumber ?? ''" />

    @if (readOnly()) {
      <div class="notice">
        This reservation is <app-status-chip [value]="existing()!.bookingStatus" /> and can no longer be changed.
        <a [routerLink]="['/reservations', existing()!.reservationId]">Open the reservation</a>
      </div>
    } @else {
      <form class="form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (formError(); as message) { <div class="alert-inline" role="alert">{{ message }}</div> }
        @if (locked()) {
          <div class="notice">The guest has checked in. Only the check-out date and guest count can be changed.</div>
        }

        <section class="panel">
          <h2>1. Guest</h2>
          @if (guest(); as g) {
            <div class="selected-card">
              <div><strong>{{ g.fullName }}</strong> <span class="muted">{{ g.guestCode }}</span></div>
              @if (!locked()) {
                <button type="button" class="btn btn-sm btn-outline-secondary" (click)="clearGuest()">Change guest</button>
              }
            </div>
          } @else {
            <label class="form-label" for="guestSearch">Find a guest</label>
            <input id="guestSearch" class="form-control" type="search" maxlength="100" [formControl]="guestQuery"
                   placeholder="Type a name, phone, code or ID number" autocomplete="off" />
            @if (guestResults().length > 0) {
              <ul class="pick-list">
                @for (g of guestResults(); track g.guestId) {
                  <li>
                    <button type="button" (click)="pickGuest(g)">
                      <span>{{ g.fullName }}</span><span class="muted">{{ g.guestCode }}, {{ g.phone }}</span>
                    </button>
                  </li>
                }
              </ul>
            } @else if (guestQuery.value.trim().length > 0 && guestSearched()) {
              <div class="form-hint">No guest found. <a routerLink="/guests/new">Register a new guest</a></div>
            }
          }
          <app-field-error [control]="form.controls.guestId" label="Guest" />
        </section>

        <section class="panel">
          <h2>2. Dates and guests</h2>
          <div class="form-grid">
            <div>
              <label class="form-label" for="checkInDate">Check-in date</label>
              <input id="checkInDate" class="form-control" type="date" formControlName="checkInDate" />
              <app-field-error [control]="form.controls.checkInDate" label="Check-in date" />
            </div>
            <div>
              <label class="form-label" for="checkOutDate">Check-out date</label>
              <input id="checkOutDate" class="form-control" type="date" formControlName="checkOutDate" />
              <app-field-error [control]="form.controls.checkOutDate" label="Check-out date" />
            </div>
            <div>
              <label class="form-label" for="guestCount">Number of guests</label>
              <input id="guestCount" class="form-control" type="number" min="1" max="10" formControlName="guestCount" />
              <app-field-error [control]="form.controls.guestCount" label="Guest count" />
            </div>
            @if (!locked()) {
              <div>
                <label class="form-label" for="typeFilter">Room type</label>
                <select id="typeFilter" class="form-select" (change)="onTypeFilter($any($event.target).value)">
                  <option value="">Any type</option>
                  @for (t of types(); track t.roomTypeId) { <option [value]="t.roomTypeId">{{ t.typeName }}</option> }
                </select>
              </div>
            }
          </div>
        </section>

        <section class="panel">
          <h2>3. Room</h2>
          @if (locked()) {
            <p class="mb-0">Room {{ existing()!.roomNumber }} ({{ existing()!.typeName }}), the guest’s current room.</p>
          } @else {
            <div class="d-flex flex-wrap align-items-center gap-3 mb-2">
              <button type="button" class="btn btn-outline-secondary" [disabled]="!datesValid() || checking()" (click)="checkAvailability()">
                Check availability
              </button>
              <span class="muted" aria-live="polite">
                @if (checking()) { Checking availability… }
                @else if (availabilityError(); as m) { {{ m }} }
                @else if (checked()) { {{ available().length }} room(s) free for {{ nights() }} night(s) }
                @else { Choose valid dates to see the rooms that are free. }
              </span>
            </div>

            @if (checked() && available().length === 0 && !checking()) {
              <p class="notice mb-0">No room is free for these dates and guest count. Try other dates or another room type.</p>
            }
            @if (available().length > 0) {
              <ul class="pick-list">
                @for (r of available(); track r.roomId) {
                  <li>
                    <button type="button" [attr.aria-pressed]="selectedRoom()?.roomId === r.roomId" (click)="pickRoom(r)">
                      <span><strong>Room {{ r.roomNumber }}</strong> <span class="muted">{{ r.typeName }}, floor {{ r.floor }}, sleeps {{ r.maxOccupancy }}</span></span>
                      <span class="num">{{ r.baseRate | currency: 'INR' : 'symbol' : '1.0-2' }} / night</span>
                    </button>
                  </li>
                }
              </ul>
            }
            <app-field-error [control]="form.controls.roomId" label="Room" />
          }

          @if (selectedRoom(); as room) {
            <div class="price-line">
              <span>{{ nights() }} night(s) in room {{ room.roomNumber }}</span>
              <span class="num">{{ total() | currency: 'INR' : 'symbol' : '1.0-2' }}</span>
            </div>
          }
        </section>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ id === null ? 'Save reservation' : 'Save changes' }}</button>
          <a class="btn btn-outline-secondary" routerLink="/reservations">Cancel</a>
        </div>
      </form>
    }
  `,
})
export class ReservationForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly reservations = inject(ReservationService);
  private readonly guests = inject(GuestService);
  private readonly rooms = inject(RoomService);
  private readonly typeSvc = inject(RoomTypeService);

  protected readonly id = formatId(this.route.snapshot.paramMap.get('id'));
  protected readonly label = label;
  private readonly today = todayIso();
  private originalCheckIn: string | null = null;
  private presetRoomId: number | null = formatId(this.route.snapshot.queryParamMap.get('roomId'));
  private availabilityTimer?: ReturnType<typeof setTimeout>;

  protected readonly existing = signal<Reservation | null>(null);
  protected readonly guest = signal<PickedGuest | null>(null);
  protected readonly guestResults = signal<Guest[]>([]);
  protected readonly guestSearched = signal(false);
  protected readonly types = signal<RoomType[]>([]);
  protected readonly typeFilter = signal<number | null>(null);
  protected readonly available = signal<Room[]>([]);
  protected readonly checking = signal(false);
  protected readonly checked = signal(false);
  protected readonly availabilityError = signal<string | null>(null);
  protected readonly nights = signal(1);
  protected readonly selectedRoom = signal<Room | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly locked = computed(() => this.existing()?.bookingStatus === 'CHECKED_IN');
  protected readonly readOnly = computed(() => {
    const s = this.existing()?.bookingStatus;
    return s === 'CHECKED_OUT' || s === 'CANCELLED';
  });
  protected readonly total = computed(() => (this.selectedRoom()?.baseRate ?? 0) * this.nights());

  protected readonly guestQuery = new FormControl('', { nonNullable: true });

  protected readonly form = this.fb.group({
    guestId: [null as number | null, [Validators.required]],
    roomId: [null as number | null, [Validators.required]],
    checkInDate: [
      todayIso(),
      [
        Validators.required,
        (c: AbstractControl): ValidationErrors | null =>
          c.value && c.value < this.today && c.value !== this.originalCheckIn
            ? { custom: 'Check-in date cannot be in the past' }
            : null,
      ],
    ],
    checkOutDate: [addDays(todayIso(), 1), [Validators.required, afterCheckIn]],
    guestCount: [1 as number | null, [Validators.required, Validators.min(1), Validators.max(10)]],
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.availabilityTimer));
    this.typeSvc.list().subscribe((t) => this.types.set(t));

    this.guestQuery.valueChanges
      .pipe(
        debounceTime(250),
        switchMap((q) => {
          const text = q.trim();
          if (!text) {
            return of<Guest[]>([]);
          }
          return this.guests.list({ q: text }).pipe(catchError(() => of<Guest[]>([])));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((list) => {
        this.guestResults.set(list.slice(0, 8));
        this.guestSearched.set(true);
      });

    const c = this.form.controls;
    c.checkInDate.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      c.checkOutDate.updateValueAndValidity();
      this.onDatesChanged();
    });
    c.checkOutDate.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.onDatesChanged());
    c.guestCount.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.onDatesChanged());

    if (this.id !== null) {
      this.loadExisting(this.id);
    } else {
      const guestId = formatId(this.route.snapshot.queryParamMap.get('guestId'));
      if (guestId !== null) {
        this.guests.get(guestId).subscribe((g) => this.pickGuest(g));
      }
      this.checkAvailability();
    }
  }

  private loadExisting(id: number): void {
    this.reservations.get(id).subscribe({
      next: (r) => {
        this.existing.set(r);
        this.originalCheckIn = r.checkInDate;
        this.presetRoomId = r.roomId;
        this.guest.set({ guestId: r.guestId, fullName: r.guestName, guestCode: r.guestCode });
        this.form.patchValue({
          guestId: r.guestId,
          roomId: r.roomId,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
          guestCount: r.guestCount,
        });
        this.nights.set(r.nights);
        if (r.bookingStatus === 'CHECKED_IN') {
          this.form.controls.guestId.disable();
          this.form.controls.roomId.disable();
          this.form.controls.checkInDate.disable();
          this.selectedRoom.set({
            roomId: r.roomId,
            roomNumber: r.roomNumber,
            floor: 0,
            roomTypeId: 0,
            typeName: r.typeName,
            baseRate: r.nights > 0 ? r.totalAmount / r.nights : 0,
            maxOccupancy: 10,
            roomStatus: 'OCCUPIED',
            active: true,
          });
        } else if (r.bookingStatus === 'CONFIRMED') {
          this.checkAvailability();
        }
      },
      error: (e: ApiError) => this.formError.set(e.message),
    });
  }

  protected pickGuest(g: Guest | PickedGuest): void {
    this.guest.set({ guestId: g.guestId, fullName: g.fullName, guestCode: g.guestCode });
    this.form.controls.guestId.setValue(g.guestId);
    this.guestResults.set([]);
    this.guestQuery.setValue('', { emitEvent: false });
    this.guestSearched.set(false);
  }

  protected clearGuest(): void {
    this.guest.set(null);
    this.form.controls.guestId.setValue(null);
    this.form.controls.guestId.markAsTouched();
  }

  protected onTypeFilter(value: string): void {
    this.typeFilter.set(value === '' ? null : Number(value));
    this.checkAvailability();
  }

  protected pickRoom(room: Room): void {
    this.selectedRoom.set(room);
    this.form.controls.roomId.setValue(room.roomId);
    this.form.controls.roomId.markAsTouched();
  }

  protected datesValid(): boolean {
    const { checkInDate, checkOutDate } = this.form.getRawValue();
    return (
      !!checkInDate &&
      !!checkOutDate &&
      checkOutDate > checkInDate &&
      (checkInDate >= this.today || checkInDate === this.originalCheckIn)
    );
  }

  private onDatesChanged(): void {
    const { checkInDate, checkOutDate } = this.form.getRawValue();
    if (checkInDate && checkOutDate && checkOutDate > checkInDate) {
      this.nights.set(nightsBetween(checkInDate, checkOutDate));
    }
    if (this.locked()) {
      return;
    }
    clearTimeout(this.availabilityTimer);
    this.availabilityTimer = setTimeout(() => this.checkAvailability(), 300);
  }

  protected checkAvailability(): void {
    if (this.locked() || !this.datesValid()) {
      return;
    }
    const { checkInDate, checkOutDate, guestCount } = this.form.getRawValue();
    this.checking.set(true);
    this.availabilityError.set(null);
    this.rooms
      .availability(checkInDate, checkOutDate, {
        roomTypeId: this.typeFilter(),
        guests: guestCount && guestCount >= 1 ? guestCount : null,
        excludeReservationId: this.id,
      })
      .subscribe({
        next: (list) => {
          this.available.set(list);
          this.checked.set(true);
          this.checking.set(false);
          const wanted = this.presetRoomId ?? this.form.controls.roomId.value;
          const match = list.find((r) => r.roomId === wanted) ?? null;
          this.presetRoomId = null;
          this.selectedRoom.set(match);
          this.form.controls.roomId.setValue(match ? match.roomId : null);
        },
        error: (e: ApiError) => {
          this.checking.set(false);
          this.availabilityError.set(e.message);
        },
      });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: ReservationRequest = {
      guestId: v.guestId as number,
      roomId: v.roomId as number,
      checkInDate: v.checkInDate,
      checkOutDate: v.checkOutDate,
      guestCount: v.guestCount as number,
    };
    this.saving.set(true);
    this.formError.set(null);
    const call = this.id === null ? this.reservations.create(body) : this.reservations.update(this.id, body);
    call.subscribe({
      next: (saved) => {
        this.toast.success(
          this.id === null ? `Reservation ${saved.reservationNumber} confirmed` : `${saved.reservationNumber} updated`,
        );
        void this.router.navigate(['/reservations', saved.reservationId]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
        if (e.status === 409) {
          this.checkAvailability();
        }
      },
    });
  }
}
