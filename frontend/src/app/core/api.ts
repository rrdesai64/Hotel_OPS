import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, finalize, throwError } from 'rxjs';

/** Error shape every page works with: a message for the user plus optional per-field messages from the API. */
export interface ApiError {
  status: number;
  message: string;
  fieldErrors: Record<string, string>;
}

export type Params = Record<string, string | number | boolean | null | undefined>;

export function toApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return {
        status: 0,
        message: 'Cannot reach the server. Check that the backend is running on port 8080.',
        fieldErrors: {},
      };
    }
    const body = err.error as { message?: string; fieldErrors?: Record<string, string> } | null;
    return {
      status: err.status,
      message: body?.message ?? `Request failed (${err.status})`,
      fieldErrors: body?.fieldErrors ?? {},
    };
  }
  return { status: -1, message: 'Something went wrong.', fieldErrors: {} };
}

/**
 * The only place HttpClient is used. Adds the /api prefix, tracks in-flight requests for the loading bar
 * and converts HTTP failures into ApiError.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly inflight = signal(0);
  readonly loading = computed(() => this.inflight() > 0);

  get<T>(path: string, params?: Params): Observable<T> {
    return this.track(() => this.http.get<T>(`/api${path}`, { params: this.toParams(params) }));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.track(() => this.http.post<T>(`/api${path}`, body));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.track(() => this.http.put<T>(`/api${path}`, body));
  }

  delete(path: string): Observable<void> {
    return this.track(() => this.http.delete<void>(`/api${path}`));
  }

  private track<T>(call: () => Observable<T>): Observable<T> {
    return defer(() => {
      this.inflight.update((n) => n + 1);
      return call().pipe(
        catchError((err) => throwError(() => toApiError(err))),
        finalize(() => this.inflight.update((n) => n - 1)),
      );
    });
  }

  private toParams(params?: Params): HttpParams {
    let result = new HttpParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== null && value !== undefined && value !== '') {
        result = result.set(key, String(value));
      }
    }
    return result;
  }
}
