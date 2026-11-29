import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { RefundFacade } from '../../../../store/refund/refund.facade';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { RefundInterface } from '../../../../types/refund';
import { DropdownListInterface, GenericResponseInterface } from '../../../../types';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';

interface BulkRefundResult { refundId: string; payerName: string | null; amount: number; status: string; message: string | null; }

@Component({
  selector: 'app-refunds',
  templateUrl: './refunds.component.html',
})
export class RefundsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  refunds: RefundInterface[] = [];
  refundStatuses: DropdownListInterface[] = [];
  loading = true;
  actionLoading = false;
  error: string | null = null;
  successMessage: string | null = null;
  rejectNotesMap: Record<string, string> = {};

  // Several pending refunds at once
  picked = new Set<string>();
  bulkRejectNotes = '';
  bulkBusy = false;
  bulkResults: BulkRefundResult[] | null = null;
  private bulkAction: 'process' | 'reject' = 'process';

  constructor(
    private refundFacade: RefundFacade,
    private sharedFacade: SharedFacade,
    private http: HttpClient,
  ) {}

  ngOnInit() {
    this.sharedFacade.getRefundStatusList();
    this.refundFacade.getRefundAll();

    this.sharedFacade.selectRefundStatusList$
      .pipe(takeUntil(this.destroy$))
      .subscribe((list) => { this.refundStatuses = list ?? []; });

    this.refundFacade.refundAll$
      .pipe(takeUntil(this.destroy$))
      .subscribe((list) => {
        this.refunds = list ?? [];
        // Keep only selections that are still pending
        const pendingIds = new Set(this.pending.map((r) => r.id));
        [...this.picked].forEach((id) => { if (!pendingIds.has(id)) this.picked.delete(id); });
      });

    this.refundFacade.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe((l) => { this.loading = l; });

    this.refundFacade.actionLoading$
      .pipe(takeUntil(this.destroy$))
      .subscribe((l) => { this.actionLoading = l; });

    this.refundFacade.error$
      .pipe(takeUntil(this.destroy$))
      .subscribe((e) => { this.error = e; });

    this.refundFacade.processSuccess$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.successMessage = 'Refund processed successfully.';
        setTimeout(() => (this.successMessage = null), 4000);
      });

    this.refundFacade.rejectSuccess$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.successMessage = 'Refund rejected.';
        setTimeout(() => (this.successMessage = null), 4000);
      });
  }

  get pending(): RefundInterface[] {
    return this.refunds.filter((r) => r.status === 0);
  }

  get allPendingPicked(): boolean {
    return this.pending.length > 0 && this.pending.every((r) => this.picked.has(r.id));
  }

  get pickedTotal(): number {
    return this.pending.filter((r) => this.picked.has(r.id)).reduce((s, r) => s + r.amount, 0);
  }

  toggle(id: string) {
    if (this.picked.has(id)) this.picked.delete(id); else this.picked.add(id);
  }

  toggleAllPending() {
    if (this.allPendingPicked) this.picked.clear(); else this.pending.forEach((r) => this.picked.add(r.id));
  }

  get bulkProblems(): BulkRefundResult[] {
    const ok = this.bulkAction === 'process' ? 'Completed' : 'Rejected';
    return (this.bulkResults ?? []).filter((r) => r.status !== ok);
  }

  get bulkSummary(): string {
    const n = this.bulkResults?.length ?? 0;
    const done = n - this.bulkProblems.length;
    return this.bulkAction === 'process'
      ? `${done} of ${n} refund${n === 1 ? '' : 's'} completed.`
      : `${done} of ${n} refund${n === 1 ? '' : 's'} rejected.`;
  }

  processSelected() {
    const n = this.picked.size;
    if (!n || !confirm(`Process ${n} refund${n === 1 ? '' : 's'} totalling ₦${this.pickedTotal.toLocaleString('en-NG', { minimumFractionDigits: 2 })}? Each one contacts the payment gateway.`)) return;
    this.runBulk('process', 'ProcessRefunds', { refundIds: [...this.picked] });
  }

  rejectSelected() {
    const n = this.picked.size;
    if (!this.bulkRejectNotes.trim()) { this.error = 'Please enter a reason for rejecting the selected refunds.'; return; }
    if (!n || !confirm(`Reject ${n} refund request${n === 1 ? '' : 's'}?`)) return;
    this.runBulk('reject', 'RejectRefunds', { refundIds: [...this.picked], notes: this.bulkRejectNotes.trim() });
  }

  private runBulk(action: 'process' | 'reject', endpoint: string, body: object) {
    this.bulkBusy = true;
    this.bulkAction = action;
    this.http.put<GenericResponseInterface<BulkRefundResult[]>>(`${environment.baseUrl}/Refund/${endpoint}`, body, { withCredentials: true })
      .subscribe({
        next: (res) => {
          this.bulkBusy = false;
          this.bulkResults = res.entity ?? [];
          this.picked.clear();
          this.bulkRejectNotes = '';
          this.loadRefunds();
        },
        error: () => (this.bulkBusy = false),
      });
  }

  loadRefunds() {
    this.refundFacade.getRefundAll();
  }

  statusLabel(s: number): string {
    return this.refundStatuses.find((r) => r.value === s)?.name ?? 'Unknown';
  }

  statusClass(s: number): string {
    switch (s) {
      case 0: return 'bg-yellow-100 text-yellow-800';
      case 1: return 'bg-blue-100 text-blue-800';
      case 2: return 'bg-green-100 text-green-800';
      case 3: return 'bg-red-100 text-red-800';
      case 4: return 'bg-gray-100 text-gray-600';
      default: return 'bg-gray-100 text-gray-600';
    }
  }

  processRefund(refundId: string) {
    if (!confirm('Process this refund? This will contact the payment gateway.')) return;
    this.refundFacade.processRefund(refundId);
  }

  rejectRefund(refundId: string) {
    const notes = this.rejectNotesMap[refundId];
    if (!notes?.trim()) { this.error = 'Please enter a reason for rejection.'; return; }
    if (!confirm('Reject this refund request?')) return;
    this.rejectNotesMap[refundId] = '';
    this.refundFacade.rejectRefund(refundId, notes);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
