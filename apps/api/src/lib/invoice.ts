import PDFDocument from 'pdfkit';
import type { Order, OrderItem, User } from '@prisma/client';

interface InvoiceData {
  order: Order;
  items: OrderItem[];
  customer: { email: string; firstName?: string; lastName?: string };
}

export function generateInvoicePdf(data: InvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).fillColor('#14532d').text('Hare Krishna Group', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#555')
      .text('Animal Care Marketplace', { align: 'left' });
    doc.moveDown(1);

    doc.fontSize(16).fillColor('#111').text('TAX INVOICE');
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#333');
    doc.text(`Invoice No: INV-${data.order.orderNumber}`);
    doc.text(`Order No: ${data.order.orderNumber}`);
    doc.text(`Date: ${data.order.createdAt.toLocaleString('en-IN')}`);
    doc.text(`Status: ${data.order.status}`);
    doc.moveDown(0.5);

    doc.text(`Customer: ${data.customer.firstName ?? ''} ${data.customer.lastName ?? ''}`.trim());
    doc.text(`Email: ${data.customer.email}`);
    doc.moveDown(1);

    const startX = 50;
    let y = doc.y;
    doc.fontSize(10).fillColor('#111');
    doc.text('Item', startX, y, { width: 220 });
    doc.text('Qty', 300, y, { width: 50 });
    doc.text('Unit', 350, y, { width: 80 });
    doc.text('Total', 430, y, { width: 120, align: 'right' });
    y += 18;
    doc.moveTo(startX, y).lineTo(550, y).strokeColor('#ccc').stroke();
    y += 6;

    for (const item of data.items) {
      doc.text(item.productName.slice(0, 48), startX, y, { width: 220 });
      doc.text(String(item.quantity), 300, y, { width: 50 });
      doc.text(`Rs.${item.unitPrice.toFixed(2)}`, 350, y, { width: 80 });
      doc.text(`Rs.${item.lineTotal.toFixed(2)}`, 430, y, { width: 120, align: 'right' });
      y += 20;
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
    }

    y += 10;
    doc.moveTo(startX, y).lineTo(550, y).strokeColor('#ccc').stroke();
    y += 10;
    doc.text(`Subtotal`, 300, y);
    doc.text(`Rs.${data.order.subtotal.toFixed(2)}`, 430, y, { align: 'right' });
    y += 18;
    if (Number(data.order.discountTotal) > 0) {
      doc.text('Discount', 300, y);
      doc.text(`- Rs.${Number(data.order.discountTotal).toFixed(2)}`, 430, y, { align: 'right' });
      y += 18;
    }
    doc.text('Delivery', 300, y);
    doc.text(`Rs.${Number(data.order.deliveryCharge).toFixed(2)}`, 430, y, { align: 'right' });
    y += 18;
    doc.text('Tax', 300, y);
    doc.text(`Rs.${Number(data.order.taxTotal).toFixed(2)}`, 430, y, { align: 'right' });
    y += 18;
    doc.fontSize(12).fillColor('#111');
    doc.text('Grand Total', 300, y);
    doc.text(`Rs.${Number(data.order.grandTotal).toFixed(2)}`, 430, y, { align: 'right' });

    doc.moveDown(2);
    doc
      .fontSize(9)
      .fillColor('#777')
      .text('This is a computer-generated invoice and does not require a physical signature.', {
        align: 'center',
      });

    doc.end();
  });
}