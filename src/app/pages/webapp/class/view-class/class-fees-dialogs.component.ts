import { Component, Inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { GenericResponseInterface } from '../../../../types';
import { downloadBlob } from '../../../../services/helper.service';
import { environment } from '../../../../../environments/environment';

const TERM_NAMES: Record<number, string> = { 1: 'First Term', 2: 'Second Term', 3: 'Third Term' };
const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, '-');
const dateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ── Receipts for a period ───────────────────────────────────────────────────

export interface ClassReceiptsDialogData { classId: string; sessionId: string; label: string; }

@Component({
  selector: 'app-class-receipts-dialog',
  template: `
    <h2 mat-dialog-title>Download receipts</h2>
    <mat-dialog-content>
      <p class="text-sm text-gray-600 mb-3">Receipts for this class's successful online payments in the period, as PDFs in a zip file.</p>
      <div class="flex gap-3">
        <label class="flex flex-col text-sm text-gray-600">From
          <input type="date" class="border border-gray-300 rounded px-2 py-1 mt-1" [(ngModel)]="from" [max]="to || today" />
        </label>
        <label class="flex flex-col text-sm text-gray-600">To
          <input type="date" class="border border-gray-300 rounded px-2 py-1 mt-1" [(ngModel)]="to" [min]="from" [max]="today" />
        </label>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="busy">Cancel</button>
      <button mat-raised-button color="primary" (click)="download()" [disabled]="busy || !from || !to || to < from">
        <mat-spinner *ngIf="busy" diameter="14" class="inline-block !mr-1"></mat-spinner> Download
      </button>
    </mat-dialog-actions>
  `,
})
export class ClassReceiptsDialogComponent {
  readonly today = dateStr(new Date());
  from = dateStr(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  to = this.today;
  busy = false;

  constructor(private http: HttpClient, private ref: MatDialogRef<ClassReceiptsDialogComponent>, @Inject(MAT_DIALOG_DATA) public data: ClassReceiptsDialogData) {}

  download(): void {
    this.busy = true;
    const params = new HttpParams({ fromObject: { classId: this.data.classId, sessionId: this.data.sessionId, from: this.from, to: this.to } });
    this.http.get(`${environment.baseUrl}/ClassFee/DownloadClassReceipts`, { params, responseType: 'blob', withCredentials: true }).subscribe({
      next: (blob) => {
        this.busy = false;
        downloadBlob(blob, safe(`Receipts - ${this.data.label} ${this.from} to ${this.to}`) + '.zip');
        this.ref.close();
      },
      error: () => (this.busy = false),
    });
  }
}

// ── Fee reminders ───────────────────────────────────────────────────────────

export interface ClassRemindersDialogData {
  classId: string;
  sessionId: string;
  // Students shown in the table (after search / status filter)
  students: { studentId: string; fullName: string; pending: number }[];
}

@Component({
  selector: 'app-class-reminders-dialog',
  template: `
    <h2 mat-dialog-title>Send fee reminders</h2>
    <mat-dialog-content style="min-width: 460px;">
      <ng-container *ngIf="!result">
        <p class="text-sm text-gray-600 mb-2">
          Emails each family (or the student, if the family has no email) how much is outstanding per term,
          with a link to pay online. Goes to the <strong>{{ owing.length }}</strong> student{{ owing.length === 1 ? '' : 's' }} shown who owe;
          balances are checked again just before sending.
        </p>
        <mat-form-field class="w-full">
          <mat-label>Note to include (optional)</mat-label>
          <textarea matInput rows="3" maxlength="500" [(ngModel)]="message" placeholder="e.g. Please pay before the end of the month"></textarea>
        </mat-form-field>
      </ng-container>
      <ng-container *ngIf="result">
        <p class="text-sm text-green-700 font-medium">{{ result.queued }} reminder{{ result.queued === 1 ? '' : 's' }} queued; they are being sent now.</p>
        <div *ngIf="result.skipped.length" class="mt-2">
          <p class="text-sm text-amber-800 font-medium">Not sent ({{ result.skipped.length }}):</p>
          <ul class="text-sm text-amber-800 list-disc list-inside max-h-40 overflow-y-auto">
            <li *ngFor="let s of result.skipped">{{ s }}</li>
          </ul>
        </div>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ result ? 'Close' : 'Cancel' }}</button>
      <button *ngIf="!result" mat-raised-button color="primary" (click)="send()" [disabled]="busy || owing.length === 0">
        <mat-spinner *ngIf="busy" diameter="14" class="inline-block !mr-1"></mat-spinner> Send {{ owing.length || '' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ClassRemindersDialogComponent {
  message = '';
  busy = false;
  result: { queued: number; skipped: string[] } | null = null;

  constructor(private http: HttpClient, @Inject(MAT_DIALOG_DATA) public data: ClassRemindersDialogData) {}

  get owing() { return this.data.students.filter((s) => s.pending > 0); }

  send(): void {
    this.busy = true;
    this.http.post<GenericResponseInterface<{ queued: number; skipped: string[] }>>(
      `${environment.baseUrl}/ClassFee/SendPaymentReminders`,
      { classId: this.data.classId, sessionId: this.data.sessionId, studentIds: this.owing.map((s) => s.studentId), message: this.message.trim() || null },
      { withCredentials: true },
    ).subscribe({
      next: (res) => { this.busy = false; this.result = res.entity; },
      error: () => (this.busy = false),
    });
  }
}

// ── Waive / restore fee items ───────────────────────────────────────────────

export interface ClassWaiveDialogData {
  classId: string;
  terms: { schoolTermSessionId: string; term: number; isCurrent: boolean }[];
}

interface FeeItemLine { feeLineId: string; studentId: string; studentNo: string; fullName: string; amount: number; paid: number; status: number; }
interface FeeItem { feeTypeId: string; feeType: string; compulsory: boolean; lines: FeeItemLine[]; }
interface WaiveResult { feeLineId: string; fullName: string; status: string; message: string | null; }

const CANCELLED = 3;

@Component({
  selector: 'app-class-waive-dialog',
  template: `
    <h2 mat-dialog-title>Waive fee items</h2>
    <mat-dialog-content style="min-width: 560px;">
      <p class="text-sm text-gray-600 mb-3">
        A waived item is no longer owed and drops out of the student's balance. Items with any payment against them cannot be waived.
        Waived items can be restored here.
      </p>
      <div class="grid grid-cols-2 gap-3">
        <mat-form-field>
          <mat-label>Term</mat-label>
          <mat-select [(ngModel)]="termId" (selectionChange)="loadItems()">
            <mat-option *ngFor="let t of data.terms" [value]="t.schoolTermSessionId">{{ termName(t.term) }}</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Fee item</mat-label>
          <mat-select [(ngModel)]="feeTypeId" (selectionChange)="picked.clear(); results = null" [disabled]="!items.length">
            <mat-option *ngFor="let i of items" [value]="i.feeTypeId">{{ i.feeType }}{{ i.compulsory ? ' (compulsory)' : '' }}</mat-option>
          </mat-select>
          <mat-hint *ngIf="termId && !loading && !items.length">No fees billed to this class for the term</mat-hint>
        </mat-form-field>
      </div>

      <div *ngIf="results" class="rounded-lg border border-gray-200 bg-gray-50 p-3 mb-2 text-sm">
        <span class="text-green-700">{{ count('Waived') + count('Restored') }} changed</span>
        <span *ngIf="count('Skipped')" class="text-amber-800"> · {{ count('Skipped') }} skipped</span>
      </div>

      <ng-container *ngIf="item">
        <div class="flex items-center justify-between text-sm mb-1">
          <mat-checkbox [checked]="allPicked" [indeterminate]="picked.size > 0 && !allPicked" (change)="toggleAll()">Select all ({{ item.lines.length }})</mat-checkbox>
          <span class="text-gray-500">{{ picked.size }} selected</span>
        </div>
        <div class="border border-gray-200 rounded max-h-72 overflow-y-auto">
          <label *ngFor="let l of item.lines" class="flex items-center gap-3 px-3 py-2 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50">
            <mat-checkbox [checked]="picked.has(l.feeLineId)" (change)="toggle(l.feeLineId)" (click)="$event.stopPropagation()"></mat-checkbox>
            <span class="flex-1 text-sm">{{ l.fullName }} <span class="text-xs text-gray-400">{{ l.studentNo }}</span></span>
            <span class="text-sm w-28 text-right">₦{{ l.amount | number:'1.2-2' }}</span>
            <span class="text-xs w-28 text-right"
                  [ngClass]="l.status === CANCELLED ? 'text-gray-500' : l.paid > 0 ? 'text-amber-700' : 'text-gray-700'">
              {{ l.status === CANCELLED ? 'Waived' : l.paid > 0 ? 'Paid ₦' + (l.paid | number:'1.0-2') : 'Unpaid' }}
            </span>
            <!-- Always present so the columns line up -->
            <span class="text-xs w-36 text-right">
              <span *ngIf="resultFor(l.feeLineId) as r" [ngClass]="r.status === 'Skipped' ? 'text-amber-700' : 'text-green-700'">
                {{ r.status === 'Waived' ? 'Just waived' : r.status === 'Restored' ? 'Just restored' : r.status }}{{ r.message ? ': ' + r.message : '' }}
              </span>
            </span>
          </label>
        </div>
        <mat-form-field class="w-full mt-3">
          <mat-label>Reason (kept in the audit trail)</mat-label>
          <input matInput maxlength="300" [(ngModel)]="reason" placeholder="e.g. Not using the school bus" />
        </mat-form-field>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="close()">Close</button>
      <button mat-stroked-button (click)="apply(true)" [disabled]="busy || toRestore === 0">Restore {{ toRestore || '' }}</button>
      <button mat-raised-button color="warn" (click)="apply(false)" [disabled]="busy || toWaive === 0">Waive {{ toWaive || '' }}</button>
    </mat-dialog-actions>
  `,
})
export class ClassWaiveDialogComponent {
  readonly CANCELLED = CANCELLED;
  readonly termName = (t: number) => TERM_NAMES[t] ?? `Term ${t}`;
  termId = '';
  feeTypeId = '';
  items: FeeItem[] = [];
  picked = new Set<string>();
  reason = '';
  loading = false;
  busy = false;
  changed = false;
  results: WaiveResult[] | null = null;

  constructor(private http: HttpClient, private ref: MatDialogRef<ClassWaiveDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: ClassWaiveDialogData) {
    this.termId = (data.terms.find((t) => t.isCurrent) ?? data.terms[0])?.schoolTermSessionId ?? '';
    if (this.termId) this.loadItems();
  }

  get item(): FeeItem | undefined { return this.items.find((i) => i.feeTypeId === this.feeTypeId); }
  private pickedLines(): FeeItemLine[] { return (this.item?.lines ?? []).filter((l) => this.picked.has(l.feeLineId)); }
  get toWaive(): number { return this.pickedLines().filter((l) => l.status !== CANCELLED && l.paid === 0).length; }
  get toRestore(): number { return this.pickedLines().filter((l) => l.status === CANCELLED).length; }
  get allPicked(): boolean { return !!this.item && this.item.lines.every((l) => this.picked.has(l.feeLineId)); }
  count(status: string): number { return this.results?.filter((r) => r.status === status).length ?? 0; }
  resultFor(id: string): WaiveResult | undefined { return this.results?.find((r) => r.feeLineId === id); }

  toggle(id: string): void { this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id); }
  toggleAll(): void {
    const lines = this.item?.lines ?? [];
    if (this.allPicked) this.picked.clear(); else lines.forEach((l) => this.picked.add(l.feeLineId));
  }

  loadItems(keepSelection = false): void {
    if (!keepSelection) { this.picked.clear(); this.results = null; }
    this.loading = true;
    const params = new HttpParams({ fromObject: { classId: this.data.classId, schoolTermSessionId: this.termId } });
    this.http.get<GenericResponseInterface<FeeItem[]>>(`${environment.baseUrl}/ClassFee/GetClassFeeItems`, { params, withCredentials: true }).subscribe({
      next: (res) => {
        this.items = res.entity ?? [];
        if (!this.items.some((i) => i.feeTypeId === this.feeTypeId)) this.feeTypeId = this.items.find((i) => !i.compulsory)?.feeTypeId ?? this.items[0]?.feeTypeId ?? '';
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  apply(restore: boolean): void {
    const ids = this.pickedLines().filter((l) => (restore ? l.status === CANCELLED : l.status !== CANCELLED && l.paid === 0)).map((l) => l.feeLineId);
    if (!ids.length) return;
    this.busy = true;
    this.http.post<GenericResponseInterface<WaiveResult[]>>(
      `${environment.baseUrl}/ClassFee/WaiveFeeItems`,
      { feeLineIds: ids, restore, reason: this.reason.trim() || null },
      { withCredentials: true },
    ).subscribe({
      next: (res) => {
        this.busy = false;
        this.results = res.entity ?? [];
        this.changed = this.changed || this.count('Waived') + this.count('Restored') > 0;
        this.picked.clear();
        this.loadItems(true);
      },
      error: () => (this.busy = false),
    });
  }

  close(): void { this.ref.close(this.changed); }
}
