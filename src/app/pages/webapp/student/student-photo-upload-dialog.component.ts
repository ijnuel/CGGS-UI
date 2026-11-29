import { Component, OnDestroy } from '@angular/core';
import { HttpBackend, HttpClient, HttpHeaders } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { EMPTY, Subject, from } from 'rxjs';
import { catchError, mergeMap, switchMap, takeUntil, tap } from 'rxjs/operators';
import { GenericResponseInterface } from '../../../types';
import { environment } from '../../../../environments/environment';

interface StudentNoMatch {
  id: string;
  studentNo: string;
  name: string;
  hasPhoto: boolean;
}

interface PhotoItem {
  file: File;
  studentNo: string;
  student: StudentNoMatch | null;
  problem: string | null;
  status: 'ready' | 'uploading' | 'done' | 'failed' | 'skipped';
  error?: string;
}

const MAX_FILES = 1000;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Upload many student photos at once. Each file is named after the student number
// (e.g. CGS-26-0012.jpg) and goes through the same upload as the photo on the student's page.
@Component({
  selector: 'app-student-photo-upload-dialog',
  template: `
    <h2 mat-dialog-title>Upload student photos</h2>
    <mat-dialog-content style="min-width: 560px;">
      <p class="text-sm text-gray-600 mb-3">
        Name each photo after the student's number, for example <span class="font-mono">CGS-26-0012.jpg</span>.
        JPG, PNG or WebP, up to 5 MB each.
      </p>
      <div class="flex items-center gap-3 flex-wrap mb-3">
        <label class="cursor-pointer">
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple class="hidden" (change)="onFiles($event)" [disabled]="uploading" />
          <span class="cancel-btn inline-block">{{ items.length ? 'Choose other photos' : 'Choose photos' }}</span>
        </label>
        <mat-checkbox [(ngModel)]="replaceExisting" [disabled]="uploading">Replace photos students already have</mat-checkbox>
      </div>

      <div *ngIf="matching" class="flex items-center gap-2 text-sm text-gray-500"><mat-spinner diameter="16"></mat-spinner> Matching files to students…</div>

      <ng-container *ngIf="items.length && !matching">
        <p class="text-sm mb-2">
          <span class="text-green-700">{{ toUpload.length }} to upload</span>
          <span *ngIf="unmatched" class="text-red-600"> · {{ unmatched }} not matched</span>
          <span *ngIf="done" class="text-gray-700"> · {{ done }} uploaded</span>
          <span *ngIf="failedCount" class="text-red-600"> · {{ failedCount }} failed</span>
        </p>
        <mat-progress-bar *ngIf="uploading" mode="determinate" [value]="progress" class="mb-2"></mat-progress-bar>
        <div class="max-h-72 overflow-y-auto border border-gray-200 rounded">
          <table class="w-full text-xs">
            <thead class="bg-gray-50 text-gray-500 uppercase tracking-wide">
              <tr><th class="text-left px-2 py-1">File</th><th class="text-left px-2 py-1">Student</th><th class="text-left px-2 py-1">Status</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let i of items" class="border-t border-gray-100">
                <td class="px-2 py-1 font-mono">{{ i.file.name }}</td>
                <td class="px-2 py-1">{{ i.student?.name || '—' }}</td>
                <td class="px-2 py-1">
                  <span *ngIf="i.problem" class="text-red-600">{{ i.problem }}</span>
                  <ng-container *ngIf="!i.problem">
                    <span *ngIf="i.status === 'ready'" class="text-gray-600">{{ i.student?.hasPhoto ? (replaceExisting ? 'Replaces current photo' : 'Has a photo — skipped') : 'Ready' }}</span>
                    <span *ngIf="i.status === 'uploading'" class="text-blue-700">Uploading…</span>
                    <span *ngIf="i.status === 'done'" class="text-green-700">Uploaded</span>
                    <span *ngIf="i.status === 'skipped'" class="text-gray-500">Skipped (has a photo)</span>
                    <span *ngIf="i.status === 'failed'" class="text-red-600">Failed: {{ i.error }}</span>
                  </ng-container>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="close()" [disabled]="uploading">{{ finished ? 'Close' : 'Cancel' }}</button>
      <button *ngIf="!finished" mat-raised-button color="primary" (click)="upload()" [disabled]="uploading || matching || toUpload.length === 0">
        Upload {{ toUpload.length || '' }} photo{{ toUpload.length === 1 ? '' : 's' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class StudentPhotoUploadDialogComponent implements OnDestroy {
  items: PhotoItem[] = [];
  replaceExisting = true;
  matching = false;
  uploading = false;
  finished = false;
  private readonly r2Http: HttpClient;
  private destroy$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    httpBackend: HttpBackend,
    private dialogRef: MatDialogRef<StudentPhotoUploadDialogComponent, boolean>,
  ) {
    // Uploads go straight to storage with a presigned URL, without the API's credentials or interceptors
    this.r2Http = new HttpClient(httpBackend);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get toUpload(): PhotoItem[] {
    return this.items.filter((i) => !i.problem && i.status === 'ready' && (this.replaceExisting || !i.student?.hasPhoto));
  }
  get unmatched(): number { return this.items.filter((i) => i.problem).length; }
  get done(): number { return this.items.filter((i) => i.status === 'done').length; }
  get failedCount(): number { return this.items.filter((i) => i.status === 'failed').length; }
  get progress(): number {
    const total = this.items.filter((i) => ['uploading', 'done', 'failed'].includes(i.status)).length || 1;
    return Math.round(((this.done + this.failedCount) / total) * 100);
  }

  onFiles(event: Event): void {
    const files = Array.from((event.target as HTMLInputElement).files ?? []).slice(0, MAX_FILES);
    (event.target as HTMLInputElement).value = '';
    this.finished = false;
    const seen = new Set<string>();
    this.items = files.map((file) => {
      const studentNo = file.name.replace(/\.[^.]+$/, '').trim();
      let problem: string | null = null;
      if (!TYPES.includes(file.type)) problem = 'Not a JPG, PNG or WebP image';
      else if (file.size > MAX_BYTES) problem = 'Larger than 5 MB';
      else if (seen.has(studentNo.toUpperCase())) problem = 'Another file has the same student number';
      seen.add(studentNo.toUpperCase());
      return { file, studentNo, student: null, problem, status: 'ready' as const };
    });
    const nos = this.items.filter((i) => !i.problem).map((i) => i.studentNo);
    if (!nos.length) return;
    this.matching = true;
    this.http.post<GenericResponseInterface<StudentNoMatch[]>>(`${environment.baseUrl}/Student/FindByStudentNos`, nos, { withCredentials: true })
      .subscribe({
        next: (res) => {
          const byNo = new Map((res.entity ?? []).map((s) => [s.studentNo.toUpperCase(), s]));
          for (const i of this.items) {
            if (i.problem) continue;
            i.student = byNo.get(i.studentNo.toUpperCase()) ?? null;
            if (!i.student) i.problem = `No student with number ${i.studentNo}`;
          }
          this.matching = false;
        },
        error: () => (this.matching = false),
      });
  }

  upload(): void {
    const queue = this.toUpload;
    this.items.filter((i) => !i.problem && i.status === 'ready' && !queue.includes(i)).forEach((i) => (i.status = 'skipped'));
    if (!queue.length) return;
    this.uploading = true;
    // Three at a time: same three steps as the single photo upload (presigned URL, PUT, save key)
    from(queue).pipe(
      mergeMap((item) => {
        item.status = 'uploading';
        const id = item.student!.id;
        return this.http.get<GenericResponseInterface<{ presignedUrl: string; objectKey: string }>>(
          `${environment.baseUrl}/Student/${id}/GetProfileImageUploadUrl`,
          { params: { fileName: item.file.name, contentType: item.file.type }, withCredentials: true },
        ).pipe(
          switchMap((res) => this.r2Http.put(res.entity.presignedUrl, item.file, { headers: new HttpHeaders({ 'Content-Type': item.file.type }) })
            .pipe(switchMap(() => this.http.put(`${environment.baseUrl}/Student/${id}/UpdateProfileImage`, { objectKey: res.entity.objectKey }, { withCredentials: true })))),
          tap(() => (item.status = 'done')),
          catchError((err) => {
            item.status = 'failed';
            item.error = typeof err === 'string' ? err : err?.message ?? 'Upload failed';
            return EMPTY;
          }),
        );
      }, 3),
      takeUntil(this.destroy$),
    ).subscribe({
      complete: () => {
        this.uploading = false;
        this.finished = true;
      },
    });
  }

  close(): void {
    this.dialogRef.close(this.done > 0);
  }
}
