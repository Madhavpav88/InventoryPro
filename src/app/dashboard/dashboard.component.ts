import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../core/api-error';
import { CATEGORIES, stockStatus } from '../models/product.model';
import { ProductService } from '../services/product.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  service = inject(ProductService);
  private toast = inject(ToastService);
  activity = computed(() => this.service.activity().slice(0, 8));

  ngOnInit(): void {
    this.loadActivity();
  }

  loadActivity(): void {
    this.service.loadActivity().subscribe({
      error: (error: unknown) => this.toast.error(apiErrorMessage(error, 'Could not load recent activity.')),
    });
  }

  stats = computed(() => {
    const list = this.service.products();
    const statuses = list.map(stockStatus);
    return {
      total: list.length,
      quantity: list.reduce((sum, product) => sum + product.quantity, 0),
      low: statuses.filter((s) => s === 'Low Stock').length,
      out: statuses.filter((s) => s === 'Out of Stock').length,
      value: list.reduce((sum, p) => sum + p.price * p.quantity, 0),
    };
  });

  categories = computed(() => {
    const list = this.service.products();
    const rows = CATEGORIES.map((name) => ({ name, count: list.filter((p) => p.category === name).length }));
    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.sort((a, b) => b.count - a.count).map((r) => ({ ...r, width: (r.count / max) * 100, share: list.length ? Math.round((r.count / list.length) * 100) : 0 }));
  });

  icon(type: string): string {
    return type === 'added' ? 'bi-plus-circle-fill' : type === 'deleted' ? 'bi-trash3-fill' : 'bi-pencil-fill';
  }

  timeAgo(iso: string): string {
    const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours} hr ago`;
    const days = Math.round(hours / 24);
    return days === 1 ? 'Yesterday' : `${days} days ago`;
  }
}
