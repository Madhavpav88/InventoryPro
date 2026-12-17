import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, HostListener, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CATEGORIES, Product, STOCK_STATUSES, formatProductId, stockStatus } from '../../models/product.model';
import { ConfirmService } from '../../services/confirm.service';
import { ExportService } from '../../services/export.service';
import { PAGE_SIZES, ProductListState, SortKey } from '../../services/product-list-state';
import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';
import { StockBadgeComponent } from '../../shared/stock-badge/stock-badge.component';
import { apiErrorMessage } from '../../core/api-error';
import { finalize } from 'rxjs';

const STATUS_RANK = { 'In Stock': 0, 'Low Stock': 1, 'Out of Stock': 2 } as const;

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, CurrencyPipe, DecimalPipe, StockBadgeComponent],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.scss',
})
export class ProductListComponent {
  products = inject(ProductService);
  private router = inject(Router);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private exporter = inject(ExportService);
  state = inject(ProductListState);

  categories = CATEGORIES;
  statuses = STOCK_STATUSES;
  pageSizes = PAGE_SIZES;
  formatId = formatProductId;
  statusOf = stockStatus;

  columns: { key: SortKey; label: string; num?: boolean }[] = [
    { key: 'id', label: 'Product ID' },
    { key: 'name', label: 'Product Name' },
    { key: 'sku', label: 'SKU' },
    { key: 'category', label: 'Category' },
    { key: 'description', label: 'Description' },
    { key: 'price', label: 'Price', num: true },
    { key: 'quantity', label: 'Quantity', num: true },
    { key: 'status', label: 'Stock Status' },
    { key: 'createdAt', label: 'Created Date' },
    { key: 'updatedAt', label: 'Updated Date' },
  ];

  selected = signal<ReadonlySet<number>>(new Set());
  highlightId = signal<number | null>(null);
  exporting = signal<'excel' | 'pdf' | null>(null);
  deleting = signal(false);
  exportMenuOpen = signal(false);

  /** Filtered and sorted result across all pages. */
  rows = computed(() => {
    const q = this.state.search().trim().toLowerCase();
    const cat = this.state.category();
    const status = this.state.status();
    const list = this.products.products().filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!status || stockStatus(p) === status) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)),
    );
    const key = this.state.sortKey();
    const dir = this.state.sortDir() === 'asc' ? 1 : -1;
    const value = (p: Product): string | number =>
      key === 'status'
        ? STATUS_RANK[stockStatus(p)]
        : key === 'createdAt'
          ? Date.parse(p.createdAt ?? '')
          : key === 'updatedAt'
            ? Date.parse(p.updatedAt ?? '')
            : p[key] as string | number;
    return [...list].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      const cmp = typeof x === 'string' ? x.localeCompare(y as string, undefined, { sensitivity: 'base' }) : x - (y as number);
      return cmp * dir || a.id - b.id;
    });
  });

  total = computed(() => this.rows().length);
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.state.pageSize())));
  currentPage = computed(() => Math.min(this.state.page(), this.totalPages()));
  pageRows = computed(() => {
    const start = (this.currentPage() - 1) * this.state.pageSize();
    return this.rows().slice(start, start + this.state.pageSize());
  });
  rangeStart = computed(() => (this.total() === 0 ? 0 : (this.currentPage() - 1) * this.state.pageSize() + 1));
  rangeEnd = computed(() => Math.min(this.currentPage() * this.state.pageSize(), this.total()));

  pages = computed<(number | '…')[]>(() => {
    const last = this.totalPages();
    const cur = this.currentPage();
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const out: (number | '…')[] = [1];
    if (cur > 3) out.push('…');
    for (let p = Math.max(2, cur - 1); p <= Math.min(last - 1, cur + 1); p++) out.push(p);
    if (cur < last - 2) out.push('…');
    out.push(last);
    return out;
  });

  allOnPageSelected = computed(() => this.pageRows().length > 0 && this.pageRows().every((p) => this.selected().has(p.id)));
  someOnPageSelected = computed(() => this.pageRows().some((p) => this.selected().has(p.id)));

  constructor() {
    // Returning from add/edit: jump to the changed product and highlight it.
    const touched = this.products.lastTouched();
    if (touched !== null) {
      const index = this.rows().findIndex((p) => p.id === touched);
      if (index >= 0) {
        this.state.page.set(Math.floor(index / this.state.pageSize()) + 1);
        this.highlightId.set(touched);
        setTimeout(() => this.highlightId.set(null), 2600);
      }
      this.products.lastTouched.set(null);
    }

    // Any change to the filters resets paging and clears the selection, so
    // Edit and Delete can never act on rows that are no longer visible.
    let first = true;
    effect(
      () => {
        this.state.search();
        this.state.category();
        this.state.status();
        this.state.pageSize();
        if (first) {
          first = false;
          return;
        }
        untracked(() => {
          this.selected.set(new Set());
          this.state.page.set(1);
        });
      },
      { allowSignalWrites: true },
    );
  }

  isSelected(id: number): boolean {
    return this.selected().has(id);
  }

  toggle(id: number): void {
    this.selected.update((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  toggleAllOnPage(): void {
    const all = this.allOnPageSelected();
    this.selected.update((s) => {
      const next = new Set(s);
      for (const p of this.pageRows()) all ? next.delete(p.id) : next.add(p.id);
      return next;
    });
  }

  sortBy(key: SortKey): void {
    if (this.state.sortKey() === key) {
      this.state.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.state.sortKey.set(key);
      this.state.sortDir.set('asc');
    }
    this.state.page.set(1);
  }

  ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
    return this.state.sortKey() === key ? (this.state.sortDir() === 'asc' ? 'ascending' : 'descending') : 'none';
  }

  goTo(page: number): void {
    this.state.page.set(Math.min(Math.max(1, page), this.totalPages()));
    this.selected.set(new Set());
  }

  setPageSize(size: number | string): void {
    this.state.setDefaultPageSize(Number(size));
  }

  applySearch(): void {
    this.state.page.set(1);
    this.selected.set(new Set());
  }

  toggleExportMenu(): void {
    this.exportMenuOpen.update((open) => !open);
  }

  @HostListener('document:click', ['$event'])
  closeExportMenuOutside(event: MouseEvent): void {
    if (event.target instanceof Element && !event.target.closest('.export-host')) {
      this.exportMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  closeExportMenuOnEscape(): void {
    this.exportMenuOpen.set(false);
  }

  addProduct(): void {
    this.router.navigate(['/products', 'new']);
  }

  editSelected(): void {
    const [id] = [...this.selected()];
    if (this.selected().size === 1) this.router.navigate(['/products', id, 'edit']);
  }

  async deleteSelected(): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length) return;
    const single = ids.length === 1 ? this.products.products().find((product) => product.id === ids[0]) : undefined;
    const ok = await this.confirm.ask({
      title: single ? 'Delete this product?' : `Delete ${ids.length} products?`,
      message: single
        ? `${single.name} will be permanently removed from your inventory.`
        : `${ids.length} selected products will be permanently removed from your inventory.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    this.deleting.set(true);
    this.products.remove(ids).pipe(finalize(() => this.deleting.set(false))).subscribe({
      next: () => {
        this.selected.set(new Set());
        this.toast.success(single ? `${single.name} deleted.` : `${ids.length} products deleted.`);
      },
      error: (error: unknown) => {
        this.toast.error(apiErrorMessage(error, 'Could not delete the selected product(s).'));
        this.products.loadProducts().subscribe({
          error: (reloadError: unknown) => this.toast.error(apiErrorMessage(reloadError, 'Could not refresh products.')),
        });
      },
    });
  }

  reloadProducts(): void {
    this.products.loadProducts().subscribe({
      error: (error: unknown) => this.toast.error(apiErrorMessage(error, 'Could not load products.')),
    });
  }

  async export(kind: 'excel' | 'pdf'): Promise<void> {
    this.exportMenuOpen.set(false);
    if (!this.rows().length) {
      this.toast.info('There are no products to export.');
      return;
    }
    this.exporting.set(kind);
    try {
      await (kind === 'excel' ? this.exporter.toExcel(this.rows()) : this.exporter.toPdf(this.rows()));
      this.toast.success(`${this.total()} products exported to ${kind === 'excel' ? 'Excel' : 'PDF'}.`);
    } catch {
      this.toast.error('The export failed. Please try again.');
    } finally {
      this.exporting.set(null);
    }
  }
}
