import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, tap, throwError } from 'rxjs';
import { API_AUTH_URL } from '../core/api.constants';

interface ApiEnvelope<T> {
  data: T;
  message?: string;
}

interface ApiUser {
  id: number;
  name: string;
  email: string;
  created_at: string | null;
}

interface ApiAuthData {
  access_token: string;
  user: ApiUser;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  createdAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly _user = signal<SessionUser | null>(null);

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly initials = computed(() => {
    const name = this._user()?.name ?? '';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join('') || '?';
  });

  restoreSession(): Observable<boolean> {
    if (!this.accessToken()) return of(false);
    if (this._user()) return of(true);

    return this.http.get<ApiEnvelope<ApiUser>>(`${API_AUTH_URL}/me`).pipe(
      map((response) => this.toSessionUser(response.data)),
      tap((user) => this._user.set(user)),
      map(() => true),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.clearSession();
          return of(false);
        }
        return throwError(() => error);
      }),
    );
  }

  login(email: string, password: string, remember: boolean): Observable<SessionUser> {
    return this.http.post<ApiEnvelope<ApiAuthData>>(`${API_AUTH_URL}/login`, {
      email: email.trim().toLowerCase(),
      password,
    }).pipe(
      map((response) => response.data),
      tap((result) => this.startSession(result, remember)),
      map((result) => this.toSessionUser(result.user)),
    );
  }

  signup(name: string, email: string, password: string): Observable<SessionUser> {
    return this.http.post<ApiEnvelope<ApiAuthData>>(`${API_AUTH_URL}/signup`, {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    }).pipe(
      map((response) => response.data),
      tap((result) => this.startSession(result, true)),
      map((result) => this.toSessionUser(result.user)),
    );
  }

  logout(): Observable<void> {
    const request = this.accessToken()
      ? this.http.post<ApiEnvelope<null>>(`${API_AUTH_URL}/logout`, {}).pipe(map(() => undefined))
      : of(undefined);
    return request.pipe(finalize(() => this.clearSession()));
  }

  updateName(name: string): Observable<SessionUser> {
    return this.http.put<ApiEnvelope<ApiUser>>(`${API_AUTH_URL}/me`, { name: name.trim() }).pipe(
      map((response) => this.toSessionUser(response.data)),
      tap((user) => this._user.set(user)),
    );
  }

  accessToken(): string | null {
    return localStorage.getItem('inventorypro_access_token')
      ?? sessionStorage.getItem('inventorypro_access_token');
  }

  handleUnauthorized(): void {
    this.clearSession();
  }

  private startSession(result: ApiAuthData, remember: boolean): void {
    this.clearSession();
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem('inventorypro_access_token', result.access_token);
    this._user.set(this.toSessionUser(result.user));
  }

  private clearSession(): void {
    localStorage.removeItem('inventorypro_access_token');
    sessionStorage.removeItem('inventorypro_access_token');
    this._user.set(null);
  }

  private toSessionUser(user: ApiUser): SessionUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.created_at,
    };
  }
}
