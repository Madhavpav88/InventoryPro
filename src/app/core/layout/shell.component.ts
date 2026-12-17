import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { apiErrorMessage } from '../../core/api-error';
import { formatProductId, stockStatus } from '../../models/product.model';
import { AuthService } from '../../services/auth.service';
import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  auth = inject(AuthService);
  private products = inject(ProductService);
  private router = inject(Router);
  private toast = inject(ToastService);

  collapsed = signal(window.innerWidth < 992);
  menu = signal<'notifications' | 'user' | null>(null);
  expandedSection = signal<'system' | 'inventory' | null>('inventory');

  constructor() {
    this.products.loadProducts().subscribe({
      error: (error: unknown) => this.toast.error(apiErrorMessage(error, 'Could not load products.')),
    });
  }

  /** Products that need attention, shown in the notification menu. */
  alerts = computed(() =>
    this.products
      .products()
      .map((p) => ({ p, status: stockStatus(p) }))
      .filter((a) => a.status !== 'In Stock')
      .sort((a, b) => a.p.quantity - b.p.quantity),
  );
  formatId = formatProductId;

  isProductsPage(): boolean {
    return this.router.url.split('?')[0] === '/products';
  }

  toggleSection(section: 'system' | 'inventory'): void {
    this.expandedSection.update((current) => current === section ? null : section);
  }

  toggleSidebar(): void {
    this.collapsed.update((value) => !value);
  }

  toggleMenu(name: 'notifications' | 'user', event: Event): void {
    event.stopPropagation();
    this.menu.update((m) => (m === name ? null : name));
  }

  logout(): void {
    this.menu.set(null);
    this.auth.logout().subscribe({
      next: () => {
        this.router.navigate(['/login']);
        this.toast.info('You have been logged out.');
      },
      error: (error: unknown) => {
        this.router.navigate(['/login']);
        this.toast.error(apiErrorMessage(error, 'Signed out locally, but server logout could not be confirmed.'));
      },
    });
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (this.menu() && !(e.target as HTMLElement).closest('.menu-host')) this.menu.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menu.set(null);
  }
}
