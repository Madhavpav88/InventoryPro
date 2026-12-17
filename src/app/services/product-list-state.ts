import { Injectable, signal } from '@angular/core';

export type SortKey = 'id' | 'name' | 'sku' | 'category' | 'description' | 'price' | 'quantity' | 'status' | 'createdAt' | 'updatedAt';

const PAGE_SIZE_KEY = 'ip_pagesize';
export const PAGE_SIZES = [10, 25, 50];

/** View state of the product table; kept in a service so it survives add/edit round trips. */
@Injectable({ providedIn: 'root' })
export class ProductListState {
  readonly search = signal('');
  readonly category = signal('');
  readonly status = signal('');
  readonly sortKey = signal<SortKey>('createdAt');
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly page = signal(1);
  readonly pageSize = signal(this.storedPageSize());

  get hasFilters(): boolean {
    return !!(this.search() || this.category() || this.status());
  }

  clearFilters(): void {
    this.search.set('');
    this.category.set('');
    this.status.set('');
  }

  /** Newest first with no filters, so a freshly added product is visible on page one. */
  showNewest(): void {
    this.clearFilters();
    this.sortKey.set('createdAt');
    this.sortDir.set('desc');
    this.page.set(1);
  }

  setDefaultPageSize(size: number): void {
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
    this.pageSize.set(size);
    this.page.set(1);
  }

  private storedPageSize(): number {
    const stored = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(stored) ? stored : 10;
  }
}
