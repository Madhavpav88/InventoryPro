import { Injectable } from '@angular/core';
import { Product, formatProductId, stockStatus } from '../models/product.model';

const HEADERS = ['Product ID', 'Product Name', 'SKU', 'Category', 'Description', 'Price', 'Quantity', 'Minimum Stock', 'Stock Status', 'Created Date', 'Updated Date'];

function toRow(p: Product): (string | number)[] {
  return [
    formatProductId(p.id), p.name, p.sku, p.category, p.description,
    p.price, p.quantity, p.minStock, stockStatus(p), p.createdAt?.slice(0, 10) ?? '', p.updatedAt?.slice(0, 10) ?? '',
  ];
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Export libraries are loaded on demand so they stay out of the initial bundle. */
@Injectable({ providedIn: 'root' })
export class ExportService {
  async toExcel(products: Product[]): Promise<void> {
    const XLSX = await import('xlsx');
    const sheet = XLSX.utils.aoa_to_sheet([HEADERS, ...products.map(toRow)]);
    sheet['!cols'] = [12, 32, 16, 18, 50, 10, 10, 14, 14, 14, 14].map((wch) => ({ wch }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Products');
    XLSX.writeFile(book, `inventorypro-products-${stamp()}.xlsx`);
  }

  async toPdf(products: Product[]): Promise<void> {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(16);
    doc.setTextColor('#172554');
    doc.text('InventoryPro - Products', 40, 40);
    doc.setFontSize(9);
    doc.setTextColor('#64748B');
    doc.text(`Generated ${new Date().toLocaleString()}  |  ${products.length} records`, 40, 56);
    autoTable(doc, {
      startY: 70,
      head: [HEADERS],
      body: products.map((p) => toRow(p).map((v, i) => (i === 5 ? (v as number).toFixed(2) : String(v)))),
      styles: { fontSize: 8, cellPadding: 4, textColor: '#172554', lineColor: '#DCE6F3' },
      headStyles: { fillColor: '#EAF2FF', textColor: '#172554', fontStyle: 'bold' },
      alternateRowStyles: { fillColor: '#F8FBFF' },
      columnStyles: { 4: { cellWidth: 200 }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
    });
    doc.save(`inventorypro-products-${stamp()}.pdf`);
  }
}
