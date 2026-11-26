import { Component, OnInit } from '@angular/core';
import { PaymentService } from '../../../core/services/api.services';
import { Payment } from '../../../core/models/api-models';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';

/**
 * Admin queue of driver refund requests.
 * Rules (enforced by the payment service when the driver asks):
 *  - cancelled within 15 minutes of booking -> full refund
 *  - after check-out -> unused prepaid amount
 * Money is only returned once the admin approves.
 */
@Component({
  selector: 'app-admin-refunds',
  template: `
<div class="dash-body">
  <div class="dash-hero">
    <div>
      <div class="hello">◉ REFUND REQUESTS</div>
      <h1>Review <em>refunds</em></h1>
      <p class="sub">
        Drivers request refunds for cancellations (within 15 minutes of booking) or unused prepaid time.
        Nothing is refunded until you approve it.
      </p>
    </div>
    <button class="btn ghost sm" (click)="load()" [disabled]="loading">Refresh</button>
  </div>

  <div class="loading" *ngIf="loading">Loading refund requests…</div>

  <div class="empty" *ngIf="!loading && !requests.length">
    <h3>No pending refund requests</h3>
    <p>New requests from drivers will appear here.</p>
  </div>

  <div class="rf-list" *ngIf="!loading && requests.length">
    <div class="rf-card" *ngFor="let p of requests">
      <div class="rf-main">
        <div class="rf-amount">₹{{ p.refundAmount ?? p.amount }}</div>
        <div class="rf-meta mono">
          PAYMENT #{{ p.id }} · BOOKING #{{ p.bookingId }} · USER #{{ p.userId }}
        </div>
        <div class="rf-meta">
          Paid ₹{{ p.amount }} · requested {{ p.refundRequestedAtUtc | date:'d MMM, h:mm a' }}
        </div>
        <div class="rf-reason" *ngIf="p.refundReason">“{{ p.refundReason }}”</div>
      </div>
      <div class="rf-actions">
        <button class="btn sm" (click)="approve(p)" [disabled]="busyId === p.id">
          {{ busyId === p.id ? '…' : 'Approve refund' }}
        </button>
        <button class="btn danger sm" (click)="reject(p)" [disabled]="busyId === p.id">Reject</button>
      </div>
    </div>
  </div>
</div>
  `,
  styleUrls: ['../../../shared/dashboard-shared.scss'],
  styles: [`
    .rf-list { display: grid; gap: 14px; margin-top: 18px; }
    .rf-card { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;
      padding: 18px 20px; border-radius: 14px; background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08); }
    .rf-amount { font-family: Fraunces, serif; font-size: 1.6rem; color: #ffd84d; }
    .rf-meta { font-size: .8rem; opacity: .75; margin-top: 4px; }
    .rf-reason { margin-top: 8px; font-style: italic; opacity: .9; }
    .rf-actions { display: flex; gap: 10px; }
  `]
})
export class AdminRefundsComponent implements OnInit {
  requests: Payment[] = [];
  loading = true;
  busyId: number | null = null;

  constructor(
    private payments$: PaymentService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.payments$.refundRequests().subscribe({
      next: list => {
        this.requests = Array.isArray(list) ? list : [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.toast.error('Could not load', 'Refund requests could not be loaded.');
      }
    });
  }

  async approve(p: Payment): Promise<void> {
    const res = await this.confirm.ask({
      title: 'Approve this refund?',
      message: `₹${p.refundAmount ?? p.amount} will be refunded to the driver for booking #${p.bookingId}.`,
      confirmLabel: 'Approve refund'
    });
    if (!res.confirmed) return;
    this.busyId = p.id;
    this.payments$.approveRefund(p.id).subscribe({
      next: () => {
        this.busyId = null;
        this.requests = this.requests.filter(x => x.id !== p.id);
        this.toast.success('Refund approved', `₹${p.refundAmount ?? p.amount} refunded.`);
      },
      error: err => {
        this.busyId = null;
        this.toast.error('Approve failed', err.error?.message || 'Could not approve.');
      }
    });
  }

  async reject(p: Payment): Promise<void> {
    const res = await this.confirm.ask({
      title: 'Reject this refund?',
      message: `The driver keeps no refund for booking #${p.bookingId}. You can add a reason they will see.`,
      confirmLabel: 'Reject',
      danger: true,
      promptDefault: '',
      promptLabel: 'Reason (shown to the driver)'
    });
    if (!res.confirmed) return;
    this.busyId = p.id;
    this.payments$.rejectRefund(p.id, res.value ?? '').subscribe({
      next: () => {
        this.busyId = null;
        this.requests = this.requests.filter(x => x.id !== p.id);
        this.toast.success('Refund rejected', `Request for payment #${p.id} was rejected.`);
      },
      error: err => {
        this.busyId = null;
        this.toast.error('Reject failed', err.error?.message || 'Could not reject.');
      }
    });
  }
}
