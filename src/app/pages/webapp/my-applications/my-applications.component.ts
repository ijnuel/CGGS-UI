import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject, takeUntil } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DropdownListInterface, GenericResponseInterface } from '../../../types';
import { SharedFacade } from '../../../store/shared/shared.facade';
import { getErrorMessageHelper } from '../../../services/helper.service';
import { NotificationTypeEnums, ToastNotificationService } from '../../../services/toast-notification.service';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';

export interface MyApplication {
  id: string;
  childName: string;
  classAppliedFor: string;
  dateOfBirth: string;
  status: number;
  appliedOn: string;
}

const STATUS = [
  { label: 'Under review', css: 'bg-amber-50 text-amber-700' },
  { label: 'Approved', css: 'bg-blue-50 text-blue-700' },
  { label: 'Not successful', css: 'bg-red-50 text-red-700' },
  { label: 'Admitted', css: 'bg-green-50 text-green-700' },
];

/** A parent's admission applications for their children, and the form to apply for another child */
@Component({
  selector: 'app-my-applications',
  templateUrl: './my-applications.component.html',
})
export class MyApplicationsComponent implements OnInit, OnDestroy {
  applications: MyApplication[] = [];
  loading = true;
  showForm = false;
  saving = false;
  classLevelOptions: { value: string; description: string }[] = [];
  genderList$: Observable<DropdownListInterface[] | null>;
  religionList$: Observable<DropdownListInterface[] | null>;
  today = new Date();
  private destroy$ = new Subject<void>();

  form = this.fb.group({
    firstName: ['', [Validators.required, Validators.maxLength(255)]],
    lastName: ['', [Validators.required, Validators.maxLength(255)]],
    middleName: ['', [Validators.maxLength(255)]],
    gender: [null as number | null, Validators.required],
    religion: [null as number | null, Validators.required],
    dateOfBirth: [null as Date | null, Validators.required],
    classLevelId: ['', Validators.required],
  });

  get f() { return this.form.controls; }

  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private sharedFacade: SharedFacade,
    private toast: ToastNotificationService,
    private dialog: MatDialog
  ) {
    this.genderList$ = this.sharedFacade.selectGenderList$;
    this.religionList$ = this.sharedFacade.selectReligionList$;
  }

  ngOnInit(): void {
    this.sharedFacade.getGenderList();
    this.sharedFacade.getReligionList();
    this.load();
    this.http.post<GenericResponseInterface<any[]>>(`${environment.baseUrl}/ClassLevel/GetAll`,
      { nestedProperties: [{ name: 'programmeType' }] }, { withCredentials: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe((res) => {
        this.classLevelOptions = (res.entity ?? [])
          .map((l) => ({ value: l.id, description: [l.programmeType?.name ?? l.name, l.level].filter((x) => x !== undefined && x !== null && x !== '').join(' ') }))
          .sort((a, b) => a.description.localeCompare(b.description, undefined, { numeric: true }));
      });
  }

  load(): void {
    this.loading = true;
    this.http.get<GenericResponseInterface<MyApplication[]>>(`${environment.baseUrl}/Application/GetMyApplications`, { withCredentials: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.applications = res.entity ?? []; this.loading = false; this.showForm = this.showForm || this.applications.length === 0; },
        error: () => (this.loading = false),
      });
  }

  status(s: number) { return STATUS[s] ?? { label: String(s), css: 'bg-gray-50 text-gray-700' }; }

  error(name: string): string | null { return getErrorMessageHelper(this.form.get(name) as FormControl); }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.saving = true;
    this.http.post<GenericResponseInterface<string>>(`${environment.baseUrl}/Application/ApplyForChild`, this.form.getRawValue(), { withCredentials: true })
      .subscribe({
        next: () => {
          this.saving = false;
          this.toast.openToast('Application submitted. The school will review it and get in touch.', NotificationTypeEnums.SUCCESS);
          this.form.reset();
          this.showForm = false;
          this.load();
        },
        // The interceptor shows the API's message
        error: () => (this.saving = false),
      });
  }

  withdraw(a: MyApplication): void {
    this.dialog.open(ConfirmDialogComponent, {
      data: { title: 'Withdraw application', message: `Withdraw the application for ${a.childName}?`, confirmText: 'Withdraw', cancelText: 'Keep it' },
    }).afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.http.post(`${environment.baseUrl}/Application/WithdrawMyApplication`, null, { params: { id: a.id }, withCredentials: true })
        .subscribe(() => { this.toast.openToast('Application withdrawn', NotificationTypeEnums.SUCCESS); this.load(); });
    });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }
}
