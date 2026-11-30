import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, Subscription, timer } from 'rxjs';
import { switchMap, takeUntil, takeWhile } from 'rxjs/operators';
import {
  BulkPaymentBatchInterface,
  BulkPaymentItemStatusEnum,
  BulkPaymentStatusEnum,
  ClassFeeService,
  ClassFeeStudentInterface,
  ClassFeeSummaryInterface,
} from '../../../../services/class-fee.service';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { DropdownListInterface } from '../../../../types';
import { ConfirmDialogComponent } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { NotificationTypeEnums, ToastNotificationService } from '../../../../services/toast-notification.service';
import { asUtc } from '../../../../shared/support-sign-in/support-sign-in.component';
import { downloadBlob } from '../../../../services/helper.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import { ClassReceiptsDialogComponent, ClassRemindersDialogComponent, ClassWaiveDialogComponent } from './class-fees-dialogs.component';

type StatusFilter = 'All' | 'Unpaid' | 'Part Paid' | 'Paid' | 'Not Billed' | 'Owing';

interface PostingEntry {
  amount: number | null;
  reference: string;
}

const TERM_NAMES: Record<number, string> = { 1: 'First Term', 2: 'Second Term', 3: 'Third Term' };
const ACTIVE = [BulkPaymentStatusEnum.Queued, BulkPaymentStatusEnum.Processing];

// A student's enrolment in the class, in the shape the class page's enrolment dialogs use
export interface ClassEnrolmentRow {
  id: string;
  studentId: string;
  classId: string;
  sessionId: string;
  streamId: string | null;
  fullName: string;
}

// Fees paid and pending for each student of a class in a session, with bulk manual payment posting.
@Component({
  selector: 'app-class-fees',
  templateUrl: './class-fees.component.html',
})
export class ClassFeesComponent implements OnInit, OnChanges, OnDestroy {
  @Input() classId = '';
  @Input() sessionId = '';
  // Used to name the exported file
  @Input() className = '';
  @Input() sessionName = '';
  // Whether the class's programme has streams (shows the stream actions)
  @Input() hasStreams = false;

  // Enrolment actions, handled by the class page (which then calls load())
  @Output() addStudents = new EventEmitter<void>();
  @Output() moveStudents = new EventEmitter<ClassEnrolmentRow[]>();
  @Output() changeStream = new EventEmitter<ClassEnrolmentRow[]>();
  @Output() editStream = new EventEmitter<ClassEnrolmentRow>();
  @Output() removeStudents = new EventEmitter<ClassEnrolmentRow[]>();

  // Ticked students (by student id)
  picked = new Set<string>();

  readonly asUtc = asUtc;
  readonly BatchStatus = BulkPaymentStatusEnum;
  readonly ItemStatus = BulkPaymentItemStatusEnum;
  readonly termName = (term: number | null) => (term ? TERM_NAMES[term] ?? `Term ${term}` : 'Whole session');
  readonly statusFilters: StatusFilter[] = ['All', 'Owing', 'Unpaid', 'Part Paid', 'Paid', 'Not Billed'];

  summary: ClassFeeSummaryInterface | null = null;
  loading = false;
  exporting = false;
  downloadingStatements = false;
  search = '';
  statusFilter: StatusFilter = 'All';

  // Bulk posting
  posting = false;
  submitting = false;
  paymentMethods: DropdownListInterface[] = [];
  targetTermId = ''; // '' = whole session, oldest term first
  readonly paymentMethodCtrl = new FormControl<string>('Cash', { nonNullable: true });
  get paymentMethod(): string { return this.paymentMethodCtrl.value; }
  paymentDate: Date = new Date();
  description = '';
  entries = new Map<string, PostingEntry>();
  readonly today = new Date();

  // Progress and history
  activeBatch: BulkPaymentBatchInterface | null = null;
  batches: BulkPaymentBatchInterface[] = [];
  expandedBatch: BulkPaymentBatchInterface | null = null;

  private poll?: Subscription;
  private destroy$ = new Subject<void>();

  constructor(
    private classFeeService: ClassFeeService,
    private sharedFacade: SharedFacade,
    private dialog: MatDialog,
    private toast: ToastNotificationService,
    private http: HttpClient,
  ) {}

  ngOnInit(): void {
    this.sharedFacade.getPaymentMethodList();
    this.sharedFacade.selectPaymentMethodList$.pipe(takeUntil(this.destroy$)).subscribe((list) => {
      // Wallet payments go through the wallet flow, so they are not offered for manual posting
      this.paymentMethods = (list ?? []).filter((m) => m.name !== 'Wallet');
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['classId'] || changes['sessionId']) && this.classId && this.sessionId) {
      this.cancelPosting();
      this.stopPolling();
      this.activeBatch = null;
      this.expandedBatch = null;
      this.load();
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Loading ───────────────────────────────────────────────────────────────

  load(): void {
    this.loading = true;
    this.classFeeService.getClassFeeSummary(this.classId, this.sessionId).subscribe({
      next: (summary) => {
        this.summary = summary;
        // Drop ticks for students no longer in the class (e.g. just moved or removed)
        const present = new Set(summary.students.map((s) => s.studentId));
        [...this.picked].forEach((id) => { if (!present.has(id)) this.picked.delete(id); });
        this.loading = false;
        if (summary.activeBulkPaymentId && this.activeBatch?.id !== summary.activeBulkPaymentId) {
          this.watchBatch(summary.activeBulkPaymentId);
        }
      },
      error: () => (this.loading = false),
    });
    this.loadBatches();
  }

  private loadBatches(): void {
    this.classFeeService.getBulkPayments(this.classId, this.sessionId).subscribe({
      next: (batches) => (this.batches = batches),
      error: () => (this.batches = []),
    });
  }

  exportToExcel(): void {
    this.exporting = true;
    this.classFeeService.exportClassFeeSummary(this.classId, this.sessionId, this.search, this.statusFilter).subscribe({
      next: (blob) => {
        this.exporting = false;
        const filter = this.statusFilter !== 'All' ? this.statusFilter : this.search.trim() ? 'Filtered' : '';
        const name = ['Class Fees', this.className, this.sessionName, filter].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '-');
        downloadBlob(blob, `${name}.xlsx`);
      },
      error: () => (this.exporting = false),
    });
  }

  private get fileLabel(): string {
    return [this.className, this.sessionName].filter(Boolean).join(' ');
  }

  // Statement PDFs for the students shown (all, unless filtered), zipped
  downloadStatements(): void {
    this.downloadingStatements = true;
    this.toast.openToast('Preparing statements… this can take a minute for a large class', NotificationTypeEnums.INFO);
    this.http.post(`${environment.baseUrl}/ClassFee/DownloadClassStatements`,
      { classId: this.classId, sessionId: this.sessionId, studentIds: this.isFiltered ? this.rows.map((r) => r.studentId) : [] },
      { responseType: 'blob', withCredentials: true },
    ).subscribe({
      next: (blob) => {
        this.downloadingStatements = false;
        downloadBlob(blob, `Statements - ${this.fileLabel}`.replace(/[\\/:*?"<>|]/g, '-') + '.zip');
      },
      error: () => (this.downloadingStatements = false),
    });
  }

  openReceipts(): void {
    this.dialog.open(ClassReceiptsDialogComponent, { width: '420px', data: { classId: this.classId, sessionId: this.sessionId, label: this.fileLabel } });
  }

  openReminders(): void {
    this.dialog.open(ClassRemindersDialogComponent, {
      width: '520px',
      data: { classId: this.classId, sessionId: this.sessionId, students: this.rows.map((r) => ({ studentId: r.studentId, fullName: r.fullName, pending: r.pending })) },
    });
  }

  openWaive(): void {
    this.dialog.open(ClassWaiveDialogComponent, { width: '680px', data: { classId: this.classId, terms: this.summary?.terms ?? [] } })
      .afterClosed().subscribe((changed) => { if (changed) this.load(); });
  }

  get isFiltered(): boolean {
    return this.statusFilter !== 'All' || !!this.search.trim();
  }

  readonly trackStudent = (_: number, s: ClassFeeStudentInterface) => s.studentId;

  enrolment(row: ClassFeeStudentInterface): ClassEnrolmentRow {
    return { id: row.studentClassId, studentId: row.studentId, classId: this.classId, sessionId: this.sessionId, streamId: row.streamId, fullName: row.fullName };
  }

  togglePicked(studentId: string): void {
    if (this.picked.has(studentId)) this.picked.delete(studentId); else this.picked.add(studentId);
  }

  get allShownPicked(): boolean {
    return this.rows.length > 0 && this.rows.every((r) => this.picked.has(r.studentId));
  }

  toggleAllShown(): void {
    if (this.allShownPicked) this.rows.forEach((r) => this.picked.delete(r.studentId));
    else this.rows.forEach((r) => this.picked.add(r.studentId));
  }

  emitPicked(output: EventEmitter<ClassEnrolmentRow[]>): void {
    const rows = (this.summary?.students ?? []).filter((s) => this.picked.has(s.studentId)).map((s) => this.enrolment(s));
    if (rows.length) output.emit(rows);
  }

  get rows(): ClassFeeStudentInterface[] {
    const q = this.search.trim().toLowerCase();
    return (this.summary?.students ?? []).filter((s) => {
      if (q && !s.fullName.toLowerCase().includes(q) && !s.studentNo.toLowerCase().includes(q)) return false;
      if (this.statusFilter === 'All') return true;
      if (this.statusFilter === 'Owing') return s.pending > 0;
      return s.status === this.statusFilter;
    });
  }

  statusClass(status: string): string {
    switch (status) {
      case 'Paid': return 'bg-green-100 text-green-700';
      case 'Part Paid': return 'bg-amber-100 text-amber-700';
      case 'Unpaid': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-500';
    }
  }

  // ── Bulk posting ──────────────────────────────────────────────────────────

  startPosting(): void {
    this.posting = true;
    this.targetTermId = '';
    this.paymentMethodCtrl.setValue('Cash');
    this.paymentDate = new Date();
    this.description = '';
    this.entries.clear();
  }

  cancelPosting(): void {
    this.posting = false;
    this.entries.clear();
  }

  entry(studentId: string): PostingEntry {
    let e = this.entries.get(studentId);
    if (!e) {
      e = { amount: null, reference: '' };
      this.entries.set(studentId, e);
    }
    return e;
  }

  // Amount still owed for what the payment will be posted against
  owedFor(row: ClassFeeStudentInterface): number {
    if (!this.targetTermId) return row.pending;
    return row.terms.find((t) => t.schoolTermSessionId === this.targetTermId)?.pending ?? 0;
  }

  // Whether the student has fees to post against (the API rejects students who have none)
  canPost(row: ClassFeeStudentInterface): boolean {
    if (!this.targetTermId) return row.billed > 0;
    return (row.terms.find((t) => t.schoolTermSessionId === this.targetTermId)?.billed ?? 0) > 0;
  }

  excessFor(row: ClassFeeStudentInterface): number {
    const amount = this.entries.get(row.studentId)?.amount ?? 0;
    return Math.max(0, amount - this.owedFor(row));
  }

  onTargetChange(): void {
    // Drop amounts for students who can no longer be posted against the new target
    for (const s of this.summary?.students ?? []) {
      if (!this.canPost(s)) this.entries.delete(s.studentId);
    }
  }

  fillOutstanding(): void {
    for (const row of this.rows) {
      const owed = this.owedFor(row);
      if (this.canPost(row) && owed > 0) this.entry(row.studentId).amount = owed;
    }
  }

  clearAmounts(): void {
    this.entries.clear();
  }

  get postingItems() {
    return (this.summary?.students ?? [])
      .filter((s) => this.canPost(s) && (this.entries.get(s.studentId)?.amount ?? 0) > 0)
      .map((s) => ({
        studentId: s.studentId,
        // To the kobo: the number input accepts more decimal places than money has
        amount: Math.round(this.entries.get(s.studentId)!.amount! * 100) / 100,
        reference: this.entries.get(s.studentId)!.reference.trim() || null,
      }));
  }

  get postingTotal(): number {
    return this.postingItems.reduce((sum, i) => sum + i.amount, 0);
  }

  get postingToWallet(): number {
    return (this.summary?.students ?? []).reduce((sum, s) => sum + (this.canPost(s) ? this.excessFor(s) : 0), 0);
  }

  get dateInvalid(): boolean {
    if (!this.paymentDate) return true;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return this.paymentDate.getTime() > endOfToday.getTime();
  }

  submit(): void {
    const items = this.postingItems;
    if (items.length === 0) {
      this.toast.openToast('Enter an amount for at least one student', NotificationTypeEnums.WARNING);
      return;
    }
    if (!this.paymentMethod) {
      this.toast.openToast('Select a payment method', NotificationTypeEnums.WARNING);
      return;
    }
    if (this.dateInvalid) {
      this.toast.openToast('Payment date cannot be in the future', NotificationTypeEnums.WARNING);
      return;
    }

    const target = this.targetTermId
      ? this.termName(this.summary?.terms.find((t) => t.schoolTermSessionId === this.targetTermId)?.term ?? null)
      : 'the whole session (oldest term first)';
    const wallet = this.postingToWallet;
    const fmt = (n: number) => '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '440px',
      data: {
        title: 'Post bulk payment',
        message: `Post ${fmt(this.postingTotal)} for ${items.length} student${items.length === 1 ? '' : 's'} against ${target} by ${this.paymentMethod}?`
          + (wallet > 0 ? ` ${fmt(wallet)} is more than what is owed and will go to the students' wallets.` : ''),
        confirmText: 'Post payments',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.submitting = true;
      this.classFeeService
        .postBulkPayment({
          classId: this.classId,
          sessionId: this.sessionId,
          schoolTermSessionId: this.targetTermId || null,
          paymentMethod: this.paymentMethod,
          paymentDate: this.toDateStr(this.paymentDate),
          description: this.description.trim() || null,
          items,
        })
        .subscribe({
          next: (batch) => {
            this.submitting = false;
            this.cancelPosting();
            this.toast.openToast('Bulk payment queued. Posting in the background…', NotificationTypeEnums.INFO);
            this.activeBatch = batch;
            this.watchBatch(batch.id);
            this.loadBatches();
          },
          error: () => (this.submitting = false),
        });
    });
  }

  // ── Progress ──────────────────────────────────────────────────────────────

  get progress(): number {
    const b = this.activeBatch;
    if (!b || b.itemCount === 0) return 0;
    return Math.round(((b.postedCount + b.failedCount) / b.itemCount) * 100);
  }

  isActive(b: BulkPaymentBatchInterface | null): boolean {
    return !!b && ACTIVE.includes(b.status);
  }

  failedItems(b: BulkPaymentBatchInterface | null) {
    return (b?.items ?? []).filter((i) => i.status === BulkPaymentItemStatusEnum.Failed);
  }

  private watchBatch(id: string): void {
    this.stopPolling();
    this.poll = timer(0, 2000)
      .pipe(
        switchMap(() => this.classFeeService.getBulkPayment(id)),
        takeWhile((b) => ACTIVE.includes(b.status), true),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (b) => {
          this.activeBatch = b;
          if (!ACTIVE.includes(b.status)) this.onBatchFinished(b);
        },
        error: () => this.stopPolling(),
      });
  }

  private onBatchFinished(b: BulkPaymentBatchInterface): void {
    if (b.status === BulkPaymentStatusEnum.Completed) {
      this.toast.openToast(`Posted payments for ${b.postedCount} student${b.postedCount === 1 ? '' : 's'}`, NotificationTypeEnums.SUCCESS);
    } else {
      this.toast.openToast(`${b.failedCount} of ${b.itemCount} payments could not be posted`, NotificationTypeEnums.WARNING);
    }
    this.load();
  }

  private stopPolling(): void {
    this.poll?.unsubscribe();
    this.poll = undefined;
  }

  dismissActive(): void {
    this.activeBatch = null;
  }

  batchStatusLabel(status: BulkPaymentStatusEnum): string {
    switch (status) {
      case BulkPaymentStatusEnum.Queued: return 'Queued';
      case BulkPaymentStatusEnum.Processing: return 'Posting';
      case BulkPaymentStatusEnum.Completed: return 'Completed';
      case BulkPaymentStatusEnum.CompletedWithErrors: return 'Completed with errors';
      default: return 'Failed';
    }
  }

  batchStatusClass(status: BulkPaymentStatusEnum): string {
    switch (status) {
      case BulkPaymentStatusEnum.Completed: return 'bg-green-100 text-green-700';
      case BulkPaymentStatusEnum.CompletedWithErrors: return 'bg-amber-100 text-amber-700';
      case BulkPaymentStatusEnum.Failed: return 'bg-red-100 text-red-700';
      default: return 'bg-blue-100 text-blue-700';
    }
  }

  toggleBatch(b: BulkPaymentBatchInterface): void {
    if (this.expandedBatch?.id === b.id) {
      this.expandedBatch = null;
      return;
    }
    this.classFeeService.getBulkPayment(b.id).subscribe((full) => (this.expandedBatch = full));
  }

  // Format as yyyy-MM-dd using local date parts to avoid timezone shifts
  private toDateStr(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
}
