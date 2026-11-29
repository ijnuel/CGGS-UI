import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { ClassListInterface, GenericResponseInterface, SchoolTermSessionListInterface } from '../../../types';
import { getClassLabel } from '../../../services/helper.service';
import { environment } from '../../../../environments/environment';

interface SubjectOption { id: string; name: string; }
interface AddedResult { classId: string; className: string; added: number; reactivated: number; alreadyThere: number; }

// Adds the same subjects to several classes for a term. Nothing is removed.
@Component({
  selector: 'app-add-subjects-to-classes-dialog',
  template: `
    <h2 mat-dialog-title>Add subjects to classes</h2>
    <mat-dialog-content style="min-width: 620px;">
      <ng-container *ngIf="!results">
        <mat-form-field class="w-full">
          <mat-label>Term</mat-label>
          <mat-select [(ngModel)]="termId">
            <mat-option *ngFor="let t of terms" [value]="t.id">{{ t.session?.name }} - {{ t.termString ?? 'Term ' + t.term }}</mat-option>
          </mat-select>
        </mat-form-field>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <div class="flex items-center justify-between text-sm mb-1">
              <mat-checkbox [checked]="all(subjects, pickedSubjects)" (change)="toggleAll(subjects, pickedSubjects)">Subjects ({{ subjects.length }})</mat-checkbox>
              <span class="text-gray-500">{{ pickedSubjects.size }}</span>
            </div>
            <div class="border border-gray-200 rounded max-h-64 overflow-y-auto">
              <label *ngFor="let s of subjects" class="flex items-center gap-2 px-2 py-1 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50">
                <mat-checkbox [checked]="pickedSubjects.has(s.id)" (change)="toggle(pickedSubjects, s.id)" (click)="$event.stopPropagation()"></mat-checkbox>
                <span class="text-sm">{{ s.name }}</span>
              </label>
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between text-sm mb-1">
              <mat-checkbox [checked]="all(classes, pickedClasses)" (change)="toggleAll(classes, pickedClasses)">Classes ({{ classes.length }})</mat-checkbox>
              <span class="text-gray-500">{{ pickedClasses.size }}</span>
            </div>
            <div class="border border-gray-200 rounded max-h-64 overflow-y-auto">
              <label *ngFor="let c of classes" class="flex items-center gap-2 px-2 py-1 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50">
                <mat-checkbox [checked]="pickedClasses.has(c.id)" (change)="toggle(pickedClasses, c.id)" (click)="$event.stopPropagation()"></mat-checkbox>
                <span class="text-sm">{{ label(c) }}</span>
              </label>
            </div>
          </div>
        </div>
        <p class="text-xs text-gray-500 mt-2">Subjects a class already has are left as they are. Default assessments are added automatically within a few minutes.</p>
      </ng-container>
      <table *ngIf="results" class="w-full text-sm">
        <thead class="text-xs text-gray-500 uppercase tracking-wide bg-gray-50">
          <tr><th class="text-left px-2 py-1">Class</th><th class="text-right px-2 py-1">Added</th><th class="text-right px-2 py-1">Switched back on</th><th class="text-right px-2 py-1">Already had</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let r of results" class="border-t border-gray-100">
            <td class="px-2 py-1">{{ r.className }}</td><td class="px-2 py-1 text-right">{{ r.added }}</td>
            <td class="px-2 py-1 text-right">{{ r.reactivated }}</td><td class="px-2 py-1 text-right">{{ r.alreadyThere }}</td>
          </tr>
        </tbody>
      </table>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="ref.close(!!results)">{{ results ? 'Done' : 'Cancel' }}</button>
      <button *ngIf="!results" mat-raised-button color="primary" (click)="add()" [disabled]="busy || !termId || !pickedSubjects.size || !pickedClasses.size">
        Add {{ pickedSubjects.size || '' }} subject{{ pickedSubjects.size === 1 ? '' : 's' }} to {{ pickedClasses.size || '' }} class{{ pickedClasses.size === 1 ? '' : 'es' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class AddSubjectsToClassesDialogComponent implements OnInit {
  terms: SchoolTermSessionListInterface[] = [];
  subjects: SubjectOption[] = [];
  classes: ClassListInterface[] = [];
  termId = '';
  pickedSubjects = new Set<string>();
  pickedClasses = new Set<string>();
  busy = false;
  results: AddedResult[] | null = null;
  readonly label = (c: ClassListInterface): string => getClassLabel(c) || c.name || '';

  constructor(private http: HttpClient, public ref: MatDialogRef<AddSubjectsToClassesDialogComponent, boolean>) {}

  ngOnInit(): void {
    const post = <T>(path: string, body: object) =>
      this.http.post<GenericResponseInterface<T>>(`${environment.baseUrl}/${path}`, body, { withCredentials: true });
    forkJoin({
      terms: post<SchoolTermSessionListInterface[]>('SchoolTermSession/GetAll', { nestedProperties: [{ name: 'session' }] }),
      subjects: post<SubjectOption[]>('Subject/GetAll', {}),
      classes: post<ClassListInterface[]>('Class/GetAll', { nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] }),
    }).subscribe(({ terms, subjects, classes }) => {
      this.terms = terms.entity ?? [];
      this.termId = this.terms.find((t) => t.isCurrent)?.id ?? '';
      this.subjects = [...(subjects.entity ?? [])].sort((a, b) => a.name.localeCompare(b.name));
      this.classes = [...(classes.entity ?? [])].sort((a, b) => this.label(a).localeCompare(this.label(b), undefined, { numeric: true }));
    });
  }

  toggle(set: Set<string>, id: string): void { set.has(id) ? set.delete(id) : set.add(id); }
  all(list: { id: string }[], set: Set<string>): boolean { return list.length > 0 && list.every((x) => set.has(x.id)); }
  toggleAll(list: { id: string }[], set: Set<string>): void { if (this.all(list, set)) set.clear(); else list.forEach((x) => set.add(x.id)); }

  add(): void {
    this.busy = true;
    this.http.post<GenericResponseInterface<AddedResult[]>>(`${environment.baseUrl}/ClassSubject/AddSubjectsToClasses`,
      { schoolTermSessionId: this.termId, classIds: [...this.pickedClasses], subjectIds: [...this.pickedSubjects] }, { withCredentials: true })
      .subscribe({ next: (res) => { this.busy = false; this.results = res.entity ?? []; }, error: () => (this.busy = false) });
  }
}
