import { Component, Inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { GenericResponseInterface } from '../../types';
import { downloadBlob } from '../../services/helper.service';
import { environment } from '../../../environments/environment';

export interface PeopleImportDialogData {
  // e.g. 'Import Staff'
  title: string;
  // Plural noun for messages, e.g. 'staff' or 'families'
  noun: string;
  // API controller, e.g. 'Staff' or 'Family'
  controller: string;
  // Import action on that controller, e.g. 'ImportStaff'
  importAction: string;
  templateFileName: string;
  // Label of the login number column, e.g. 'Staff No'
  loginLabel: string;
}

interface ImportedPersonInterface {
  row: number;
  name: string;
  loginNo: string;
  email: string;
}

interface PeopleImportResultInterface {
  created: number;
  errors: string[];
  records: ImportedPersonInterface[];
}

// Download the Excel template, upload it, and see who was created (with their login numbers) and
// which rows failed. Each row is created with a login account, as the single Create form does.
@Component({
  selector: 'app-people-import-dialog',
  templateUrl: './people-import-dialog.component.html',
})
export class PeopleImportDialogComponent {
  file: File | null = null;
  downloading = false;
  importing = false;
  result: PeopleImportResultInterface | null = null;

  constructor(
    private http: HttpClient,
    private dialogRef: MatDialogRef<PeopleImportDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: PeopleImportDialogData,
  ) {}

  downloadTemplate(): void {
    this.downloading = true;
    this.http.get(`${environment.baseUrl}/${this.data.controller}/DownloadImportTemplate`, { responseType: 'blob', withCredentials: true })
      .subscribe({
        next: (blob) => { this.downloading = false; downloadBlob(blob, this.data.templateFileName); },
        error: () => (this.downloading = false),
      });
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.file = input.files?.[0] ?? null;
    this.result = null;
  }

  upload(): void {
    if (!this.file || this.importing) return;
    const form = new FormData();
    form.append('file', this.file);
    this.importing = true;
    this.http.post<GenericResponseInterface<PeopleImportResultInterface>>(
      `${environment.baseUrl}/${this.data.controller}/${this.data.importAction}`, form, { withCredentials: true },
    ).subscribe({
      next: (res) => { this.importing = false; this.result = res.entity; },
      error: () => (this.importing = false),
    });
  }

  // CSV of everyone created, so their login numbers can be handed out
  downloadCreated(): void {
    if (!this.result?.records.length) return;
    const esc = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Row', 'Name', this.data.loginLabel, 'Email'].map(esc).join(',')]
      .concat(this.result.records.map((r) => [String(r.row), r.name, r.loginNo, r.email].map(esc).join(',')));
    downloadBlob(new Blob([lines.join('\r\n')], { type: 'text/csv' }), `Imported ${this.data.noun}.csv`);
  }

  close(): void {
    this.dialogRef.close((this.result?.created ?? 0) > 0);
  }
}
