import { Component, computed, input } from '@angular/core';
import { StockStatus } from '../../models/product.model';

@Component({
  selector: 'app-stock-badge',
  standalone: true,
  template: `<span class="stock-badge" [class]="'stock-badge ' + cls()"><span class="dot"></span>{{ status() }}</span>`,
})
export class StockBadgeComponent {
  status = input.required<StockStatus>();
  cls = computed(() => ({ 'In Stock': 'ok', 'Low Stock': 'low', 'Out of Stock': 'out' })[this.status()]);
}
