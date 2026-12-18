import { DestroyRef, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ApiError } from './api';

/**
 * Loading / error / items state for a list page, with a debounced reload for search boxes.
 * Create it in a component field initializer: it cancels its request and timer when the page is destroyed.
 */
export class ListState<T> {
  readonly items = signal<T[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly loaded = signal(false);

  private sub?: Subscription;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly fetch: () => Observable<T[]>) {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.sub?.unsubscribe();
    });
  }

  reload(): void {
    clearTimeout(this.timer);
    this.sub?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.sub = this.fetch().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
        this.loaded.set(true);
      },
      error: (e: ApiError) => {
        this.error.set(e.message);
        this.loading.set(false);
      },
    });
  }

  reloadSoon(ms = 250): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reload(), ms);
  }
}
