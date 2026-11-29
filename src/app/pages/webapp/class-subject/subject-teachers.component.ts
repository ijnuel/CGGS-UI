import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { GenericResponseInterface, SchoolTermSessionListInterface } from '../../../types';
import { NotificationTypeEnums, ToastNotificationService } from '../../../services/toast-notification.service';
import { environment } from '../../../../environments/environment';

interface TeacherRow { classSubjectId: string; classId: string; className: string; level: number; subjectName: string; staffId: string | null; staffName: string | null; }
interface StaffOption { id: string; firstName: string; lastName: string; staffNo: string; }

// Subject teachers for every class in a term, edited in one grid and saved together
@Component({
  selector: 'app-subject-teachers',
  template: `
    <div class="p-6">
      <div class="flex items-center gap-3 mb-4">
        <button mat-icon-button routerLink="/app/class-subject"><mat-icon>arrow_back</mat-icon></button>
        <div>
          <h3 class="text-xl font-semibold">Subject Teachers</h3>
          <p class="text-sm text-gray-500">Choose the teacher for each class subject, then save. Teachers can enter scores only for their subjects.</p>
        </div>
      </div>
      <div class="bg-white rounded-lg shadow-md p-6">
        <div class="flex items-center gap-3 flex-wrap mb-3">
          <mat-form-field class="w-72">
            <mat-label>Term</mat-label>
            <mat-select [(ngModel)]="termId" (selectionChange)="load()">
              <mat-option *ngFor="let t of terms" [value]="t.id">{{ t.session?.name }} - {{ t.termString ?? 'Term ' + t.term }}</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field class="w-64">
            <mat-label>Search class or subject</mat-label>
            <input matInput [(ngModel)]="search" />
          </mat-form-field>
          <mat-form-field class="w-64">
            <mat-label>Set teacher for all shown</mat-label>
            <mat-select [(ngModel)]="fillStaffId" (selectionChange)="fillShown()">
              <mat-option [value]="''">No teacher</mat-option>
              <mat-option *ngFor="let s of staff" [value]="s.id">{{ s.lastName }} {{ s.firstName }}</mat-option>
            </mat-select>
          </mat-form-field>
          <span class="flex-1"></span>
          <span class="text-sm text-gray-600">{{ changes.size }} change{{ changes.size === 1 ? '' : 's' }}</span>
          <button mat-stroked-button (click)="discard()" [disabled]="!changes.size || saving">Discard</button>
          <button mat-raised-button color="primary" (click)="save()" [disabled]="!changes.size || saving">Save</button>
        </div>
        <div *ngIf="loading" class="flex justify-center py-8"><mat-spinner diameter="28"></mat-spinner></div>
        <div *ngIf="!loading" class="overflow-x-auto border border-gray-200 rounded-lg">
          <table class="w-full text-sm">
            <thead class="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
              <tr><th class="text-left px-3 py-2">Class</th><th class="text-left px-3 py-2">Subject</th><th class="text-left px-3 py-2 w-80">Teacher</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of shown" class="border-t border-gray-100" [class.bg-amber-50]="changes.has(r.classSubjectId)">
                <td class="px-3 py-1">{{ r.className }}</td>
                <td class="px-3 py-1">{{ r.subjectName }}</td>
                <td class="px-3 py-1">
                  <select class="w-full border border-gray-300 rounded px-2 py-1 bg-white" [ngModel]="current(r) ?? ''" (ngModelChange)="set(r, $event)" [attr.aria-label]="'Teacher for ' + r.className + ' ' + r.subjectName">
                    <option value="">— No teacher —</option>
                    <option *ngFor="let s of staff" [value]="s.id">{{ s.lastName }} {{ s.firstName }} ({{ s.staffNo }})</option>
                  </select>
                </td>
              </tr>
              <tr *ngIf="shown.length === 0"><td colspan="3" class="px-3 py-6 text-center text-gray-400">No class subjects for this term.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class SubjectTeachersComponent implements OnInit {
  terms: SchoolTermSessionListInterface[] = [];
  staff: StaffOption[] = [];
  rows: TeacherRow[] = [];
  termId = '';
  search = '';
  fillStaffId: string | null = null;
  // classSubjectId -> new staffId ('' = none)
  changes = new Map<string, string>();
  loading = false;
  saving = false;

  constructor(private http: HttpClient, private toast: ToastNotificationService) {}

  ngOnInit(): void {
    this.http.post<GenericResponseInterface<SchoolTermSessionListInterface[]>>(`${environment.baseUrl}/SchoolTermSession/GetAll`, { nestedProperties: [{ name: 'session' }] }, { withCredentials: true })
      .subscribe((res) => {
        this.terms = res.entity ?? [];
        this.termId = this.terms.find((t) => t.isCurrent)?.id ?? this.terms[0]?.id ?? '';
        this.load();
      });
    this.http.post<GenericResponseInterface<StaffOption[]>>(`${environment.baseUrl}/Staff/GetAll`, {}, { withCredentials: true })
      .subscribe((res) => (this.staff = [...(res.entity ?? [])].sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`))));
  }

  load(): void {
    if (!this.termId) return;
    this.changes.clear();
    this.loading = true;
    this.http.get<GenericResponseInterface<TeacherRow[]>>(`${environment.baseUrl}/ClassSubject/GetSubjectTeachers`,
      { params: new HttpParams().set('schoolTermSessionId', this.termId), withCredentials: true })
      .subscribe({ next: (res) => { this.rows = res.entity ?? []; this.loading = false; }, error: () => (this.loading = false) });
  }

  get shown(): TeacherRow[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.rows.filter((r) => r.className.toLowerCase().includes(q) || r.subjectName.toLowerCase().includes(q)) : this.rows;
  }

  current(r: TeacherRow): string | null {
    return this.changes.has(r.classSubjectId) ? this.changes.get(r.classSubjectId)! : r.staffId;
  }

  set(r: TeacherRow, staffId: string): void {
    if ((r.staffId ?? '') === (staffId ?? '')) this.changes.delete(r.classSubjectId);
    else this.changes.set(r.classSubjectId, staffId ?? '');
  }

  fillShown(): void {
    if (this.fillStaffId === null) return;
    this.shown.forEach((r) => this.set(r, this.fillStaffId!));
    setTimeout(() => (this.fillStaffId = null));
  }

  discard(): void { this.changes.clear(); }

  save(): void {
    const body = [...this.changes.entries()].map(([classSubjectId, staffId]) => ({ classSubjectId, staffId: staffId || null }));
    this.saving = true;
    this.http.post<GenericResponseInterface<number>>(`${environment.baseUrl}/ClassSubject/AssignSubjectTeachers`, body, { withCredentials: true })
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.toast.openToast(`Saved ${res.entity} teacher assignment${res.entity === 1 ? '' : 's'}`, NotificationTypeEnums.SUCCESS);
          this.load();
        },
        error: () => (this.saving = false),
      });
  }
}
