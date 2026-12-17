import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product, formatProductId, stockStatus } from '../../models/product.model';
import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';
import { BreadcrumbComponent, Crumb } from '../../shared/breadcrumb/breadcrumb.component';
import { StockBadgeComponent } from '../../shared/stock-badge/stock-badge.component';
import { apiErrorMessage } from '../../core/api-error';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [RouterLink, DatePipe, CurrencyPipe, DecimalPipe, BreadcrumbComponent, StockBadgeComponent],
  templateUrl: './product-details.component.html',
})
export class ProductDetailsComponent implements OnInit {
  product: Product | null = null;
  loading = signal(true);
  loadError = signal<string | null>(null);
  formatId = formatProductId;
  statusOf = stockStatus;
  crumbs: Crumb[] = [{ label: 'Products', link: '/products' }, { label: 'Product Details' }];
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ProductService);
  private toast = inject(ToastService);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      this.toast.error('That product ID is invalid.');
      this.router.navigate(['/products']);
      return;
    }
    this.loadProduct(id);
  }

  retry(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isSafeInteger(id) && id > 0) this.loadProduct(id);
  }

  private loadProduct(id: number): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.service.getById(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (product) => this.product = product,
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.toast.error('That product no longer exists.');
          this.router.navigate(['/products']);
          return;
        }
        this.loadError.set(apiErrorMessage(error, 'Could not load this product.'));
      },
    });
  }
}
