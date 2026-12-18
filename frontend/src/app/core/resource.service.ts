import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient, Params } from './api';

/** Typed GET (collection and by id), POST, PUT and DELETE for one REST resource. */
export abstract class ResourceService<Req, Res> {
  protected readonly api = inject(ApiClient);

  protected constructor(protected readonly base: string) {}

  list(params?: Params): Observable<Res[]> {
    return this.api.get<Res[]>(this.base, params);
  }

  get(id: number): Observable<Res> {
    return this.api.get<Res>(`${this.base}/${id}`);
  }

  create(body: Req): Observable<Res> {
    return this.api.post<Res>(this.base, body);
  }

  update(id: number, body: Req): Observable<Res> {
    return this.api.put<Res>(`${this.base}/${id}`, body);
  }

  remove(id: number): Observable<void> {
    return this.api.delete(`${this.base}/${id}`);
  }
}
