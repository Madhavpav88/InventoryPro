import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  link?: string;
}

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav aria-label="Breadcrumb" class="crumbs">
      @for (c of items(); track c.label; let last = $last) {
        @if (c.link && !last) {
          <a [routerLink]="c.link">{{ c.label }}</a>
          <span class="sep" aria-hidden="true">/</span>
        } @else {
          <span class="current" aria-current="page">{{ c.label }}</span>
        }
      }
    </nav>
  `,
})
export class BreadcrumbComponent {
  items = input.required<Crumb[]>();
}
