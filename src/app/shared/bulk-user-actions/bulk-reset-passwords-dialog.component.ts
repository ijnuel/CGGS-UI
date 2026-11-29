import { Component, Inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { GenericResponseInterface } from '../../types';
import { downloadBlob } from '../../services/helper.service';
import { environment } from '../../../environments/environment';

export interface BulkUserRow {
  userId: string;
  name: string;
}

interface BulkResetItem {
  userId: string;
  name: string;
  userName: string;
  email: string;
  password: string | null;
  emailSent: boolean;
  emailError: string | null;
  error: string | null;
}

// Super admin: reset several users' passwords at once. The new passwords exist only in this dialog
// (the API does not store them) and are gone once it closes.
@Component({
  selector: 'app-bulk-reset-passwords-dialog',
  template: `
    <h2 mat-dialog-title>Reset {{ data.length }} password{{ data.length === 1 ? '' : 's' }}</h2>
    <mat-dialog-content style="min-width: 520px;">
      <ng-container *ngIf="!results">
        <p class="text-sm text-gray-600 mb-3">
          Each selected user gets a new temporary password. Their current password stops working immediately,
          and they must choose a new one the next time they sign in.
        </p>
        <ul class="text-sm text-gray-700 list-disc list-inside max-h-40 overflow-y-auto mb-3">
          <li *ngFor="let u of data">{{ u.name || u.userId }}</li>
        </ul>
        <mat-checkbox [(ngModel)]="sendEmail" [disabled]="resetting">Email each user their new password (where they have an email address)</mat-checkbox>
      </ng-container>

      <ng-container *ngIf="results">
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 mb-3 flex gap-2 text-sm text-amber-900">
          <mat-icon class="!text-amber-600 flex-shrink-0">visibility</mat-icon>
          <span>These passwords are shown only once. Download or copy them now: they cannot be viewed again after you close this window.</span>
        </div>
        <p class="text-sm mb-2">
          <span class="text-green-700">{{ succeeded }} reset</span>
          <span *ngIf="failed" class="text-red-600"> · {{ failed }} failed</span>
          <span *ngIf="emailed" class="text-gray-600"> · {{ emailed }} emailed</span>
        </p>
        <div class="max-h-72 overflow-y-auto border border-gray-200 rounded">
          <table class="w-full text-xs">
            <thead class="bg-gray-50 text-gray-500 uppercase tracking-wide">
              <tr><th class="text-left px-2 py-1">Name</th><th class="text-left px-2 py-1">Username</th><th class="text-left px-2 py-1">New password</th><th class="text-left px-2 py-1">Email</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of results" class="border-t border-gray-100 align-top">
                <td class="px-2 py-1">{{ r.name || '—' }}</td>
                <td class="px-2 py-1">{{ r.userName || '—' }}</td>
                <td class="px-2 py-1 font-mono">
                  <span *ngIf="r.password">{{ r.password }}</span>
                  <span *ngIf="!r.password" class="text-red-600 font-sans">{{ r.error }}</span>
                </td>
                <td class="px-2 py-1">
                  <span *ngIf="r.emailSent" class="text-green-700">Sent</span>
                  <span *ngIf="r.emailError" class="text-amber-700">{{ r.emailError }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <ng-container *ngIf="!results">
        <button mat-button (click)="close()" [disabled]="resetting">Cancel</button>
        <button mat-raised-button color="warn" (click)="reset()" [disabled]="resetting">
          <mat-spinner *ngIf="resetting" diameter="14" class="inline-block !mr-1"></mat-spinner>
          Reset passwords
        </button>
      </ng-container>
      <ng-container *ngIf="results">
        <button mat-stroked-button (click)="copyAll()"><mat-icon>{{ copied ? 'check' : 'content_copy' }}</mat-icon> {{ copied ? 'Copied' : 'Copy all' }}</button>
        <button mat-stroked-button (click)="download()"><mat-icon>download</mat-icon> Download</button>
        <button mat-raised-button color="primary" (click)="close()">Done</button>
      </ng-container>
    </mat-dialog-actions>
  `,
})
export class BulkResetPasswordsDialogComponent {
  sendEmail = false;
  resetting = false;
  copied = false;
  results: BulkResetItem[] | null = null;

  constructor(
    private http: HttpClient,
    private dialogRef: MatDialogRef<BulkResetPasswordsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: BulkUserRow[],
  ) {}

  get succeeded(): number { return this.results?.filter((r) => r.password).length ?? 0; }
  get failed(): number { return this.results?.filter((r) => !r.password).length ?? 0; }
  get emailed(): number { return this.results?.filter((r) => r.emailSent).length ?? 0; }

  reset(): void {
    this.resetting = true;
    this.http.post<GenericResponseInterface<BulkResetItem[]>>(
      `${environment.baseUrl}/Account/AdminResetPasswords`,
      { userIds: this.data.map((u) => u.userId), sendEmail: this.sendEmail },
      { withCredentials: true },
    ).subscribe({
      next: (res) => { this.resetting = false; this.results = res.entity ?? []; },
      error: () => (this.resetting = false),
    });
  }

  private lines(separator: string): string[] {
    const esc = (v: string) => (separator === ',' ? `"${(v ?? '').replace(/"/g, '""')}"` : v ?? '');
    return [['Name', 'Username', 'Password'].map(esc).join(separator)]
      .concat((this.results ?? []).filter((r) => r.password).map((r) => [r.name, r.userName, r.password!].map(esc).join(separator)));
  }

  copyAll(): void {
    navigator.clipboard?.writeText(this.lines('\t').join('\n')).then(() => (this.copied = true));
  }

  download(): void {
    downloadBlob(new Blob([this.lines(',').join('\r\n')], { type: 'text/csv' }), 'Reset passwords.csv');
  }

  close(): void {
    // Drop the passwords from memory as the dialog closes
    this.results = null;
    this.dialogRef.close();
  }
}
