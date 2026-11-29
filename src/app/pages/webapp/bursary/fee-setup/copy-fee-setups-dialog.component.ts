import { Component, Inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ClassListInterface, GenericResponseInterface, SchoolTermSessionListInterface } from '../../../../types';
import { environment } from '../../../../../environments/environment';

export interface CopyFeeSetupsDialogData {
  classes: ClassListInterface[];
  terms: SchoolTermSessionListInterface[];
  classLabel: (c: ClassListInterface) => string;
  termLabel: (t: SchoolTermSessionListInterface) => string;
  sourceClassId: string | null;
  termId: string | null;
}

interface CopyResult { classId: string; className: string; created: number; updated: number; unchanged: number; skipped: string[]; }

// Copies one class's fee setup for a term to other classes (optionally into another term)
@Component({
  selector: 'app-copy-fee-setups-dialog',
  template: `
    <h2 mat-dialog-title>Copy fee setup to other classes</h2>
    <mat-dialog-content style="min-width: 560px;">
      <ng-container *ngIf="!results">
        <div class="grid grid-cols-2 gap-3">
          <mat-form-field>
            <mat-label>Copy from class</mat-label>
            <mat-select [(ngModel)]="sourceClassId">
              <mat-option *ngFor="let c of data.classes" [value]="c.id">{{ data.classLabel(c) }}</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Term</mat-label>
            <mat-select [(ngModel)]="termId">
              <mat-option *ngFor="let t of data.terms" [value]="t.id">{{ data.termLabel(t) }}</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-span-2">
            <mat-label>Copy into term</mat-label>
            <mat-select [(ngModel)]="targetTermId">
              <mat-option [value]="null">Same term</mat-option>
              <mat-option *ngFor="let t of data.terms" [value]="t.id">{{ data.termLabel(t) }}</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
        <div class="flex items-center justify-between text-sm mb-1">
          <mat-checkbox [checked]="allPicked" [indeterminate]="picked.size > 0 && !allPicked" (change)="toggleAll()">Copy to all other classes ({{ targets.length }})</mat-checkbox>
          <span class="text-gray-500">{{ picked.size }} selected</span>
        </div>
        <div class="border border-gray-200 rounded max-h-60 overflow-y-auto mb-3">
          <label *ngFor="let c of targets" class="flex items-center gap-3 px-3 py-1.5 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50">
            <mat-checkbox [checked]="picked.has(c.id)" (change)="toggle(c.id)" (click)="$event.stopPropagation()"></mat-checkbox>
            <span class="text-sm">{{ data.classLabel(c) }}</span>
          </label>
        </div>
        <mat-checkbox [(ngModel)]="overwrite">Update amounts of items a class already has</mat-checkbox>
        <p class="text-xs text-gray-500 ml-10">Otherwise existing items keep their amounts. Fees are not generated: run Generate Fees afterwards.</p>
      </ng-container>

      <ng-container *ngIf="results">
        <table class="w-full text-sm">
          <thead class="text-xs text-gray-500 uppercase tracking-wide bg-gray-50">
            <tr><th class="text-left px-2 py-1">Class</th><th class="text-right px-2 py-1">Added</th><th class="text-right px-2 py-1">Updated</th><th class="text-right px-2 py-1">Unchanged</th></tr>
          </thead>
          <tbody>
            <ng-container *ngFor="let r of results">
              <tr class="border-t border-gray-100">
                <td class="px-2 py-1">{{ r.className }}</td>
                <td class="px-2 py-1 text-right">{{ r.created }}</td>
                <td class="px-2 py-1 text-right">{{ r.updated }}</td>
                <td class="px-2 py-1 text-right">{{ r.unchanged }}</td>
              </tr>
              <tr *ngFor="let s of r.skipped"><td colspan="4" class="px-2 pb-1 text-xs text-amber-700">Not copied: {{ s }}</td></tr>
            </ng-container>
          </tbody>
        </table>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="close()">{{ results ? 'Done' : 'Cancel' }}</button>
      <button *ngIf="!results" mat-raised-button color="primary" (click)="copy()" [disabled]="busy || !sourceClassId || !termId || picked.size === 0">
        <mat-spinner *ngIf="busy" diameter="14" class="inline-block !mr-1"></mat-spinner> Copy to {{ picked.size || '' }} class{{ picked.size === 1 ? '' : 'es' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class CopyFeeSetupsDialogComponent {
  sourceClassId: string | null;
  termId: string | null;
  targetTermId: string | null = null;
  overwrite = false;
  picked = new Set<string>();
  busy = false;
  results: CopyResult[] | null = null;

  constructor(private http: HttpClient, private ref: MatDialogRef<CopyFeeSetupsDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: CopyFeeSetupsDialogData) {
    this.sourceClassId = data.sourceClassId;
    this.termId = data.termId;
  }

  // Every class except the source (the source itself is allowed when copying into another term)
  get targets(): ClassListInterface[] {
    const sameTerm = !this.targetTermId || this.targetTermId === this.termId;
    return this.data.classes.filter((c) => !sameTerm || c.id !== this.sourceClassId);
  }
  get allPicked(): boolean { return this.targets.length > 0 && this.targets.every((c) => this.picked.has(c.id)); }
  toggle(id: string): void { this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id); }
  toggleAll(): void { if (this.allPicked) this.picked.clear(); else this.targets.forEach((c) => this.picked.add(c.id)); }

  copy(): void {
    const targetIds = this.targets.filter((c) => this.picked.has(c.id)).map((c) => c.id);
    if (!targetIds.length) return;
    this.busy = true;
    this.http.post<GenericResponseInterface<CopyResult[]>>(`${environment.baseUrl}/Fee/CopyFeeSetups`, {
      sourceClassId: this.sourceClassId, schoolTermSessionId: this.termId, targetSchoolTermSessionId: this.targetTermId,
      targetClassIds: targetIds, overwriteExisting: this.overwrite,
    }, { withCredentials: true }).subscribe({
      next: (res) => { this.busy = false; this.results = res.entity ?? []; },
      error: () => (this.busy = false),
    });
  }

  close(): void { this.ref.close(!!this.results); }
}
