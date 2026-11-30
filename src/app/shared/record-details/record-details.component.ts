import { Component, Input, OnChanges } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Location } from '@angular/common';
import { environment } from '../../../environments/environment';
import { GenericResponseInterface } from '../../types';

export interface RecordDetailField {
  label: string;
  /** Dot path into the record, e.g. 'session.name' */
  path: string;
  type?: 'text' | 'date' | 'boolean' | 'number';
  /** Custom display; gets the value at path and the whole record */
  format?: (value: any, record: any) => string | null | undefined;
}

export interface NestedPropertyQuery { name: string; innerNestedProperties?: NestedPropertyQuery[]; }

/**
 * Read-only details card for an entity's view page. Loads the record with its related
 * entities through {Entity}/GetByProperties so names show instead of ids.
 */
@Component({
  selector: 'app-record-details',
  templateUrl: './record-details.component.html',
})
export class RecordDetailsComponent implements OnChanges {
  @Input({ required: true }) title = '';
  /** API controller name, e.g. 'Family' */
  @Input({ required: true }) entity = '';
  @Input({ required: true }) id: string | null = null;
  @Input() fields: RecordDetailField[] = [];
  @Input() nestedProperties: NestedPropertyQuery[] = [];
  /** Optional route for an Edit button */
  @Input() editLink: string | null = null;

  record: any = null;
  loading = false;
  error: string | null = null;

  constructor(private http: HttpClient, private location: Location) {}

  ngOnChanges(): void {
    if (!this.entity || !this.id) return;
    this.loading = true;
    this.error = null;
    this.http.post<GenericResponseInterface<any>>(`${environment.baseUrl}/${this.entity}/GetByProperties`,
      { queryProperties: [{ name: 'id', value: this.id }], nestedProperties: this.nestedProperties },
      { withCredentials: true })
      .subscribe({
        next: res => { this.record = res.entity; this.loading = false; },
        error: () => { this.error = 'This record could not be loaded.'; this.loading = false; },
      });
  }

  display(field: RecordDetailField): string {
    const value = field.path.split('.').reduce((o: any, k) => (o == null ? o : o[k]), this.record);
    if (field.format) return field.format(value, this.record) || '—';
    if (value === null || value === undefined || value === '') return '—';
    switch (field.type) {
      case 'boolean': return value ? 'Yes' : 'No';
      case 'date': {
        const d = new Date(value);
        return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
      default: return String(value);
    }
  }

  goBack(): void { this.location.back(); }
}
