import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CATEGORIES, ProductInput } from '../../models/product.model';
import { ProductListState } from '../../services/product-list-state';
import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';
import { BreadcrumbComponent, Crumb } from '../../shared/breadcrumb/breadcrumb.component';
import { apiErrorMessage } from '../../core/api-error';
import { finalize } from 'rxjs';

type FieldName = 'name' | 'sku' | 'category' | 'description' | 'price' | 'quantity' | 'minStock';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [ReactiveFormsModule, BreadcrumbComponent],
  templateUrl: './product-form.component.html',
})
export class ProductFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private svc = inject(ProductService);
  private state = inject(ProductListState);
  private router = inject(Router);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  categories = CATEGORIES;
  editId: number | null = null;
  submitted = false;
  loadingProduct = signal(false);
  saving = signal(false);
  loadError = signal<string | null>(null);
  saveError = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    sku: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9-]*$/), Validators.maxLength(30), (c: AbstractControl): ValidationErrors | null => (c.value && this.svc.skuExists(c.value, this.editId) ? { taken: true } : null)]],
    category: ['', Validators.required],
    description: ['', Validators.maxLength(500)],
    price: [null as number | null, [Validators.required, Validators.min(0.01), Validators.max(1_000_000)]],
    quantity: [null as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    minStock: [0 as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
  });

  ngOnInit(): void {
    const param = this.route.snapshot.paramMap.get('id');
    if (param === null) return;

    const id = Number(param);
    if (!Number.isSafeInteger(id) || id < 1) {
      this.toast.error('That product ID is invalid.');
      this.router.navigate(['/products']);
      return;
    }

    this.editId = id;
    this.loadProduct(id);
  }

  retryLoad(): void {
    if (this.editId !== null) this.loadProduct(this.editId);
  }

  private loadProduct(id: number): void {
    this.loadError.set(null);
    this.loadingProduct.set(true);
    this.svc.getById(id).pipe(finalize(() => this.loadingProduct.set(false))).subscribe({
      next: (product) => this.form.patchValue(product),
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

  get isEdit(): boolean { return this.editId !== null; }

  get crumbs(): Crumb[] {
    return [{ label: 'Products', link: '/products' }, { label: this.isEdit ? 'Edit Product' : 'Add Product' }];
  }

  showError(name: FieldName): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty || this.submitted);
  }

  save(): void {
    this.submitted = true;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      document.querySelector<HTMLElement>('.is-invalid')?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const input: ProductInput = {
      name: v.name.trim(),
      sku: v.sku.trim().toUpperCase(),
      category: v.category,
      description: v.description.trim(),
      price: Math.round(Number(v.price) * 100) / 100,
      quantity: Number(v.quantity),
      minStock: Number(v.minStock),
    };
    this.saveError.set(null);
    this.saving.set(true);
    const request = this.editId !== null
      ? this.svc.update(this.editId, input)
      : this.svc.add(input);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        if (this.editId === null) {
          this.state.showNewest();
          this.toast.success(`${input.name} added.`);
        } else {
          this.toast.success(`${input.name} updated.`);
        }
        this.router.navigate(['/products']);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.form.controls.sku.setErrors({ taken: true });
          this.form.controls.sku.markAsTouched();
        }
        this.saveError.set(apiErrorMessage(error, 'Could not save this product.'));
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/products']);
  }
}
