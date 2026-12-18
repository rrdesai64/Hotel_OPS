import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api';
import { ListState } from '../../core/list-state';
import { HousekeepingTask, ROOM_STATUSES, Room, RoomStatus, TaskStatus, label } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/notify';
import { HousekeepingService, RoomService } from '../../core/services';
import { PageHeader } from '../../ui/page-header';

type View = 'tasks' | 'rooms';
const COMPLETED_LIMIT = 8;

@Component({
  selector: 'app-housekeeping-board',
  imports: [RouterLink, DatePipe, PageHeader],
  template: `
    <app-page-header title="Housekeeping" subtitle="Cleaning tasks and the readiness of every room.">
      <a class="btn btn-primary" routerLink="/housekeeping/new">Add task</a>
    </app-page-header>

    <div class="tabs" role="tablist" aria-label="Housekeeping views">
      <button type="button" role="tab" [attr.aria-selected]="view() === 'tasks'" (click)="view.set('tasks')">Task board</button>
      <button type="button" role="tab" [attr.aria-selected]="view() === 'rooms'" (click)="view.set('rooms')">Room status</button>
    </div>

    @if (tasks.error() || roomState.error()) {
      <div class="alert-inline" role="alert">{{ tasks.error() || roomState.error() }}
        <button type="button" class="btn btn-sm btn-outline-danger ms-2" (click)="reloadAll()">Try again</button>
      </div>
    }

    @if (view() === 'tasks') {
      <div class="toolbar">
        <label class="visually-hidden" for="q">Search tasks</label>
        <input id="q" class="form-control" type="search" maxlength="100" placeholder="Search room, assignee, type or remarks"
               [value]="q()" (input)="q.set($any($event.target).value); tasks.reloadSoon()" />
        <span class="result-count" aria-live="polite">{{ tasks.items().length }} task(s)</span>
      </div>

      <div class="kanban">
        @for (col of columns(); track col.status) {
          <section class="kan-col" [attr.aria-label]="col.title">
            <h2><span>{{ col.title }}</span><span class="muted">{{ col.total }}</span></h2>
            @for (t of col.items; track t.taskId) {
              <article class="task-card" [class]="'status-' + slug(t.taskStatus)">
                <div class="top">
                  <a class="room-no row-link" [routerLink]="['/rooms', t.roomId]">Room {{ t.roomNumber }}</a>
                  @if (t.overdue) { <span class="chip chip-overdue"><i></i>Overdue</span> }
                </div>
                <div class="sub">{{ label(t.taskType) }}, {{ t.taskDate | date: 'd MMM' }}</div>
                <div class="sub">{{ t.assignedTo || 'Unassigned' }}{{ t.reservationNumber ? ', ' + t.reservationNumber : '' }}</div>
                @if (t.remarks) { <p class="remarks">{{ t.remarks }}</p> }
                <div class="card-actions">
                  @if (t.taskStatus === 'PENDING') {
                    <button type="button" class="btn btn-sm btn-primary" (click)="start(t)">Start</button>
                  }
                  @if (t.taskStatus !== 'COMPLETED') {
                    <button type="button" class="btn btn-sm btn-primary" (click)="complete(t)">Mark complete</button>
                    <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/housekeeping', t.taskId, 'edit']">Edit</a>
                  }
                  @if (t.taskStatus === 'PENDING') {
                    <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(t)">Delete</button>
                  }
                </div>
              </article>
            } @empty {
              <p class="mini-empty">Nothing here.</p>
            }
            @if (col.hidden > 0) {
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="showAllCompleted.set(true)">
                Show {{ col.hidden }} older completed
              </button>
            }
          </section>
        }
      </div>
    } @else {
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
                <div class="tile" [class]="'status-' + slug(r.roomStatus)">
                  <a class="no row-link" [routerLink]="['/rooms', r.roomId]">{{ r.roomNumber }}</a>
                  <div class="meta">{{ r.typeName }}, {{ openCount(r.roomId) }} open task(s)</div>
                  @if (r.roomStatus === 'OCCUPIED') {
                    <div class="state">Occupied</div>
                    <div class="meta">Check out to change</div>
                  } @else {
                    <label class="visually-hidden" [for]="'st-' + r.roomId">Status of room {{ r.roomNumber }}</label>
                    <select [id]="'st-' + r.roomId" class="form-select form-select-sm mt-1"
                            (change)="setStatus(r, $any($event.target).value)">
                      @for (s of settable; track s) {
                        <option [value]="s" [selected]="s === r.roomStatus">{{ label(s) }}</option>
                      }
                    </select>
                  }
                </div>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class HousekeepingBoard {
  private readonly taskSvc = inject(HousekeepingService);
  private readonly roomSvc = inject(RoomService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly view = signal<View>('tasks');
  protected readonly q = signal('');
  protected readonly showAllCompleted = signal(false);
  protected readonly label = label;
  protected readonly slug = (v: string) => v.toLowerCase().replace(/_/g, '-');
  protected readonly settable: RoomStatus[] = ROOM_STATUSES.filter((s) => s !== 'OCCUPIED');

  protected readonly tasks = new ListState<HousekeepingTask>(() => this.taskSvc.list({ q: this.q() }));
  protected readonly roomState = new ListState<Room>(() => this.roomSvc.list({ active: true }));

  protected readonly columns = computed(() => {
    const items = this.tasks.items();
    const open = (status: TaskStatus) =>
      items.filter((t) => t.taskStatus === status).sort((a, b) => a.taskDate.localeCompare(b.taskDate) || a.taskId - b.taskId);
    const completed = items.filter((t) => t.taskStatus === 'COMPLETED');
    const shown = this.showAllCompleted() ? completed : completed.slice(0, COMPLETED_LIMIT);
    return [
      { status: 'PENDING', title: 'Pending', items: open('PENDING'), total: open('PENDING').length, hidden: 0 },
      { status: 'IN_PROGRESS', title: 'In progress', items: open('IN_PROGRESS'), total: open('IN_PROGRESS').length, hidden: 0 },
      { status: 'COMPLETED', title: 'Completed', items: shown, total: completed.length, hidden: completed.length - shown.length },
    ];
  });

  protected readonly floors = computed(() => {
    const byFloor = new Map<number, Room[]>();
    for (const room of this.roomState.items()) {
      byFloor.set(room.floor, [...(byFloor.get(room.floor) ?? []), room]);
    }
    return [...byFloor.entries()].sort((a, b) => a[0] - b[0]).map(([floor, rooms]) => ({ floor, rooms }));
  });

  constructor() {
    this.reloadAll();
  }

  protected reloadAll(): void {
    this.tasks.reload();
    this.roomState.reload();
  }

  protected openCount(roomId: number): number {
    return this.tasks.items().filter((t) => t.roomId === roomId && t.taskStatus !== 'COMPLETED').length;
  }

  protected start(t: HousekeepingTask): void {
    this.taskSvc.start(t.taskId).subscribe({
      next: () => {
        this.toast.success(`Cleaning started in room ${t.roomNumber}`);
        this.reloadAll();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected complete(t: HousekeepingTask): void {
    this.taskSvc.complete(t.taskId).subscribe({
      next: (done) => {
        this.toast.success(`Task completed. Room ${done.roomNumber} is now ${label(done.roomStatus).toLowerCase()}`);
        this.reloadAll();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected async remove(t: HousekeepingTask): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete this task?',
      message: `The pending ${label(t.taskType).toLowerCase()} task for room ${t.roomNumber} will be removed.`,
      confirmLabel: 'Delete task',
      danger: true,
    });
    if (!ok) return;
    this.taskSvc.remove(t.taskId).subscribe({
      next: () => {
        this.toast.success('Task deleted');
        this.reloadAll();
      },
      error: (e: ApiError) => this.toast.error(e.message),
    });
  }

  protected setStatus(room: Room, value: string): void {
    this.roomSvc
      .update(room.roomId, {
        roomNumber: room.roomNumber,
        floor: room.floor,
        roomTypeId: room.roomTypeId,
        roomStatus: value as RoomStatus,
        active: null,
      })
      .subscribe({
        next: () => {
          this.toast.success(`Room ${room.roomNumber} set to ${label(value).toLowerCase()}`);
          this.reloadAll();
        },
        error: (e: ApiError) => {
          this.toast.error(e.message);
          this.roomState.reload();
        },
      });
  }
}
