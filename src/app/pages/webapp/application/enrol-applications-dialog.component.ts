import { Component, Inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ClassListInterface, GenericResponseInterface } from '../../../types';
import { getClassLabel } from '../../../services/helper.service';
import { environment } from '../../../../environments/environment';

export interface BulkApplicationResult { applicationId: string; name: string; status: string; message: string | null; }
export interface ApplicationBulkDialogData { action: 'Approve' | 'Reject' | 'Enroll'; applicationIds: string[]; }

// Approve, reject or enrol several applications; enrolling asks for the class
@Component({
  selector: 'app-application-bulk-dialog',
  template: `
    <h2 mat-dialog-title>{{ title }}</h2>
    <mat-dialog-content style="min-width: 460px;">
      <ng-container *ngIf="!results">
        <p class="text-sm text-gray-600 mb-3">
          {{ data.applicationIds.length }} application{{ data.applicationIds.length === 1 ? '' : 's' }} selected.
          <ng-container *ngIf="data.action === 'Enroll'">Each applicant becomes a student in the class you choose, with a login and their family linked. Rejected applications are skipped.</ng-container>
          <ng-container *ngIf="data.action !== 'Enroll'">Enrolled applications are skipped.</ng-container>
        </p>
        <mat-form-field *ngIf="data.action === 'Enroll'" class="w-full">
          <mat-label>Class</mat-label>
          <mat-select [(ngModel)]="classId" (ngModelChange)="onClassChange()">
            <mat-option *ngFor="let c of classes" [value]="c.id">{{ label(c) }}</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field *ngIf="data.action === 'Enroll' && streams.length" class="w-full">
          <mat-label>Stream</mat-label>
          <mat-select [(ngModel)]="streamId">
            <mat-option *ngFor="let s of streams" [value]="s.id">{{ s.name }}</mat-option>
          </mat-select>
        </mat-form-field>
      </ng-container>
      <ng-container *ngIf="results">
        <p class="text-sm font-medium" [class.text-green-700]="done > 0">{{ done }} {{ doneLabel }}.</p>
        <ul *ngIf="problems.length" class="text-sm text-amber-800 list-disc list-inside mt-2 max-h-48 overflow-y-auto">
          <li *ngFor="let r of problems">{{ r.name }}: {{ r.status }}{{ r.message ? ' — ' + r.message : '' }}</li>
        </ul>
      </ng-container>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="ref.close(!!results)">{{ results ? 'Done' : 'Cancel' }}</button>
      <button *ngIf="!results" mat-raised-button [color]="data.action === 'Reject' ? 'warn' : 'primary'" (click)="run()"
              [disabled]="busy || (data.action === 'Enroll' && (!classId || (streams.length > 0 && !streamId)))">
        <mat-spinner *ngIf="busy" diameter="14" class="inline-block !mr-1"></mat-spinner> {{ data.action === 'Enroll' ? 'Enrol' : data.action }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ApplicationBulkDialogComponent implements OnInit {
  classes: ClassListInterface[] = [];
  classId = '';
  // Students in a programme with streams need one (as on the student form), or stream fees don't apply
  streamId = '';
  streams: { id: string; name: string }[] = [];
  private allStreams: { id: string; name: string; programTypeId: string }[] = [];
  busy = false;
  results: BulkApplicationResult[] | null = null;
  readonly label = (c: ClassListInterface): string => getClassLabel(c) || c.name || '';

  constructor(private http: HttpClient, public ref: MatDialogRef<ApplicationBulkDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: ApplicationBulkDialogData) {}

  get title(): string { return { Approve: 'Approve applications', Reject: 'Reject applications', Enroll: 'Enrol applicants' }[this.data.action]; }
  get doneStatus(): string { return { Approve: 'Approved', Reject: 'Rejected', Enroll: 'Enrolled' }[this.data.action]; }
  get doneLabel(): string { return this.doneStatus.toLowerCase(); }
  get done(): number { return this.results?.filter((r) => r.status === this.doneStatus).length ?? 0; }
  get problems(): BulkApplicationResult[] { return this.results?.filter((r) => r.status !== this.doneStatus) ?? []; }

  ngOnInit(): void {
    if (this.data.action !== 'Enroll') return;
    this.http.post<GenericResponseInterface<ClassListInterface[]>>(`${environment.baseUrl}/Class/GetAll`,
      { nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] }, { withCredentials: true })
      .subscribe((res) => (this.classes = [...(res.entity ?? [])].sort((a, b) => this.label(a).localeCompare(this.label(b), undefined, { numeric: true }))));
    this.http.post<GenericResponseInterface<any[]>>(`${environment.baseUrl}/ProgrammeTypeStream/GetAll`, {}, { withCredentials: true })
      .subscribe((res) => (this.allStreams = res.entity ?? []));
  }

  onClassChange(): void {
    const programTypeId = this.classes.find((c) => c.id === this.classId)?.classLevel?.programmeTypeId;
    this.streams = this.allStreams.filter((s) => s.programTypeId === programTypeId);
    this.streamId = this.streams.length === 1 ? this.streams[0].id : '';
  }

  run(): void {
    this.busy = true;
    this.http.post<GenericResponseInterface<BulkApplicationResult[]>>(`${environment.baseUrl}/Application/BulkAction`,
      { applicationIds: this.data.applicationIds, action: this.data.action, classId: this.classId || null, streamId: this.streamId || null }, { withCredentials: true })
      .subscribe({ next: (res) => { this.busy = false; this.results = res.entity ?? []; }, error: () => (this.busy = false) });
  }
}
