import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, forkJoin, map, Observable, of, tap, throwError } from 'rxjs';
import { API_ACTIVITY_URL, API_PRODUCTS_URL } from '../core/api.constants';
import { ActivityEntry, Product, ProductInput } from '../models/product.model';

interface ApiEnvelope<T> {
  data: T;
  message?: string;
}

interface ApiProduct {
  id: number;
  name: string;
  sku: string;
  category: string;
  description: string | null;
  price: number;
  quantity: number | null;
  min_stock: number | null;
  created_at: string | null;
  updated_at: string | null;
}

interface ApiActivityEntry {
  id: number;
  type: ActivityEntry['type'];
  text: string;
  at: string;
}

function fromApi(product: ApiProduct): Product {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    description: product.description ?? '',
    price: product.price,
    quantity: product.quantity ?? 0,
    minStock: product.min_stock ?? 5,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
  };
}

function toApi(input: ProductInput): Omit<ApiProduct, 'id' | 'created_at' | 'updated_at'> {
  return {
    name: input.name,
    sku: input.sku,
    category: input.category,
    description: input.description,
    price: input.price,
    quantity: input.quantity,
    min_stock: input.minStock,
  };
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly _products = signal<Product[]>([]);
  private readonly _activity = signal<ActivityEntry[]>([]);

  readonly products = this._products.asReadonly();
  readonly activity = this._activity.asReadonly();
  readonly lastTouched = signal<number | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly activityLoading = signal(false);
  readonly activityError = signal<string | null>(null);

  loadProducts(): Observable<Product[]> {
    this.loading.set(true);
    this.loadError.set(null);
    return this.http.get<ApiEnvelope<ApiProduct[]>>(`${API_PRODUCTS_URL}/`).pipe(
      map((response) => response.data.map(fromApi)),
      tap((products) => this._products.set(products)),
      catchError((error: unknown) => {
        this.loadError.set('Products could not be loaded from the server.');
        return throwError(() => error);
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  loadActivity(): Observable<ActivityEntry[]> {
    this.activityLoading.set(true);
    this.activityError.set(null);
    return this.http.get<ApiEnvelope<ApiActivityEntry[]>>(`${API_ACTIVITY_URL}/`).pipe(
      map((response) => response.data),
      tap((entries) => this._activity.set(entries)),
      catchError((error: unknown) => {
        this.activityError.set('Recent activity could not be loaded.');
        return throwError(() => error);
      }),
      finalize(() => this.activityLoading.set(false)),
    );
  }

  getById(id: number): Observable<Product> {
    return this.http.get<ApiEnvelope<ApiProduct>>(`${API_PRODUCTS_URL}/${id}`).pipe(
      map((response) => fromApi(response.data)),
    );
  }

  skuExists(sku: string, excludeId?: number | null): boolean {
    const wanted = sku.trim().toLowerCase();
    return this._products().some((product) => product.sku.toLowerCase() === wanted && product.id !== excludeId);
  }

  add(input: ProductInput): Observable<Product> {
    return this.http.post<ApiEnvelope<ApiProduct>>(`${API_PRODUCTS_URL}/`, toApi(input)).pipe(
      map((response) => fromApi(response.data)),
      tap((product) => {
        this._products.update((products) => [product, ...products]);
        this.lastTouched.set(product.id);
      }),
    );
  }

  update(id: number, input: ProductInput): Observable<Product> {
    return this.http.put<ApiEnvelope<ApiProduct>>(`${API_PRODUCTS_URL}/${id}`, toApi(input)).pipe(
      map((response) => fromApi(response.data)),
      tap((updated) => {
        this._products.update((products) => products.map((product) => product.id === id ? updated : product));
        this.lastTouched.set(id);
      }),
    );
  }

  remove(ids: number[]): Observable<void> {
    if (!ids.length) return of(undefined);
    const requests = ids.map((id) => this.http.delete<ApiEnvelope<null>>(`${API_PRODUCTS_URL}/${id}`));
    return forkJoin(requests).pipe(
      map(() => undefined),
      tap(() => {
        this._products.update((products) => products.filter((product) => !ids.includes(product.id)));
      }),
    );
  }
}
