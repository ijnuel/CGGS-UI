import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { GenericResponseInterface } from '../types';
import { environment } from '../../environments/environment';

export interface ClassFeeTermInterface {
  schoolTermSessionId: string;
  term: number;
  isCurrent: boolean;
}

export interface ClassFeeStudentTermInterface {
  schoolTermSessionId: string;
  term: number;
  feeId: string | null;
  billed: number;
  paid: number;
  pending: number;
}

export interface ClassFeeStudentInterface {
  studentId: string;
  // The student's enrolment in the class for the session
  studentClassId: string;
  streamId: string | null;
  streamName: string | null;
  studentNo: string;
  fullName: string;
  terms: ClassFeeStudentTermInterface[];
  billed: number;
  paid: number;
  pending: number;
  walletBalance: number;
  status: 'Paid' | 'Part Paid' | 'Unpaid' | 'Not Billed';
}

export interface ClassFeeSummaryInterface {
  classId: string;
  sessionId: string;
  terms: ClassFeeTermInterface[];
  students: ClassFeeStudentInterface[];
  totalBilled: number;
  totalPaid: number;
  totalPending: number;
  totalWalletBalance: number;
  paidCount: number;
  partPaidCount: number;
  unpaidCount: number;
  notBilledCount: number;
  activeBulkPaymentId: string | null;
}

export enum BulkPaymentStatusEnum {
  Queued = 0,
  Processing = 1,
  Completed = 2,
  CompletedWithErrors = 3,
  Failed = 4,
}

export enum BulkPaymentItemStatusEnum {
  Pending = 0,
  Posted = 1,
  Failed = 2,
}

export interface BulkPaymentItemInterface {
  id: string;
  studentId: string;
  studentNo: string;
  fullName: string;
  amount: number;
  reference: string | null;
  status: BulkPaymentItemStatusEnum;
  appliedToFees: number;
  creditedToWallet: number;
  error: string | null;
  processedAt: string | null;
}

export interface BulkPaymentBatchInterface {
  id: string;
  classId: string;
  sessionId: string;
  schoolTermSessionId: string | null;
  term: number | null;
  paymentMethod: string;
  paymentDate: string;
  description: string | null;
  status: BulkPaymentStatusEnum;
  totalAmount: number;
  itemCount: number;
  postedCount: number;
  failedCount: number;
  pendingCount: number;
  createdDate: string;
  createdBy: string | null;
  startedAt: string | null;
  completedAt: string | null;
  items: BulkPaymentItemInterface[];
}

export interface BulkPaymentRequestInterface {
  classId: string;
  sessionId: string;
  schoolTermSessionId: string | null;
  paymentMethod: string;
  paymentDate: string;
  description: string | null;
  items: { studentId: string; amount: number; reference: string | null }[];
}

@Injectable({
  providedIn: 'root',
})
export class ClassFeeService {
  private readonly baseUrl = `${environment.baseUrl}/ClassFee`;

  constructor(private http: HttpClient) {}

  getClassFeeSummary(classId: string, sessionId: string): Observable<ClassFeeSummaryInterface> {
    return this.get('GetClassFeeSummary', { classId, sessionId });
  }

  // search and status match the page's filters, so the file holds the rows shown there
  exportClassFeeSummary(classId: string, sessionId: string, search = '', status = 'All'): Observable<Blob> {
    let params = new HttpParams({ fromObject: { classId, sessionId } });
    if (search.trim()) params = params.set('search', search.trim());
    if (status && status !== 'All') params = params.set('status', status);
    return this.http.get(`${this.baseUrl}/ExportClassFeeSummary`, {
      params,
      responseType: 'blob',
      withCredentials: true,
    });
  }

  postBulkPayment(request: BulkPaymentRequestInterface): Observable<BulkPaymentBatchInterface> {
    return this.http
      .post<GenericResponseInterface<BulkPaymentBatchInterface>>(`${this.baseUrl}/PostBulkPayment`, request, { withCredentials: true })
      .pipe(map((r) => r.entity));
  }

  getBulkPayment(id: string): Observable<BulkPaymentBatchInterface> {
    return this.get('GetBulkPayment', { id });
  }

  getBulkPayments(classId: string, sessionId: string): Observable<BulkPaymentBatchInterface[]> {
    return this.get('GetBulkPayments', { classId, sessionId });
  }

  private get<T>(action: string, query: Record<string, string>): Observable<T> {
    const params = new HttpParams({ fromObject: query });
    return this.http
      .get<GenericResponseInterface<T>>(`${this.baseUrl}/${action}`, { params, withCredentials: true })
      .pipe(map((r) => r.entity));
  }
}
