import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import { filter, take, takeUntil } from 'rxjs/operators';
import { ClassFacade } from '../../../../store/class/class.facade';
import { SchoolTermSessionFacade } from '../../../../store/school-term-session/school-term-session.facade';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ClassListInterface, GenericResponseInterface, SchoolTermSessionListInterface } from '../../../../types';
import { ToastNotificationService, NotificationTypeEnums } from '../../../../services/toast-notification.service';
import { getErrorMessageHelper, getClassLabel } from '../../../../services/helper.service';
import { environment } from '../../../../../environments/environment';

interface ClassFeeGenerationResultInterface {
  classId: string;
  className: string;
  status: 'Generated' | 'Skipped' | 'Failed';
  students: number;
  message: string | null;
}

// Generates a term's fees for one, several or all classes in one go
@Component({
  selector: 'app-generate-fees',
  templateUrl: './generate-fees.component.html',
  styleUrls: ['./generate-fees.component.scss'],
})
export class GenerateFeesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  generating = false;

  allClasses: ClassListInterface[] = [];
  allTermSessions: SchoolTermSessionListInterface[] = [];

  allWithStudents = false;
  classSearch = '';
  pickedClassIds = new Set<string>();
  results: ClassFeeGenerationResultInterface[] | null = null;

  getTermLabel = (ts: SchoolTermSessionListInterface): string => {
    const term = ts.termString ?? `Term ${ts.term}`;
    const session = ts.session?.name ?? '';
    return `${session} - ${term}`;
  };

  getClassLabelFn = (c: ClassListInterface): string => getClassLabel(c) || c?.name || '';

  form: FormGroup<{ schoolTermSessionId: FormControl }>;

  constructor(
    private classFacade: ClassFacade,
    private schoolTermSessionFacade: SchoolTermSessionFacade,
    private fb: FormBuilder,
    private http: HttpClient,
    private toastService: ToastNotificationService
  ) {
    this.form = this.fb.group({
      schoolTermSessionId: ['', Validators.required],
    });
  }

  ngOnInit() {
    this.classFacade.getClassAll({ nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] });
    this.schoolTermSessionFacade.getSchoolTermSessionAll({ nestedProperties: [{ name: 'session' }] });

    this.classFacade.classAll$.pipe(takeUntil(this.destroy$)).subscribe(classes => {
      this.allClasses = [...(classes ?? [])].sort((a, b) => this.getClassLabelFn(a).localeCompare(this.getClassLabelFn(b), undefined, { numeric: true }));
    });

    this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(takeUntil(this.destroy$)).subscribe(sessions => {
      this.allTermSessions = sessions ?? [];
    });

    this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(
      filter(sessions => !!sessions && sessions!.length > 0),
      take(1),
      takeUntil(this.destroy$),
    ).subscribe(sessions => {
      const current = sessions!.find(s => s.isCurrent);
      if (current) this.form.controls.schoolTermSessionId.setValue(current.id);
    });
  }

  getErrorMessage(controlName: string): string | null {
    const control = this.form.get(controlName) as FormControl;
    return getErrorMessageHelper(control);
  }

  get filteredClasses(): ClassListInterface[] {
    const q = this.classSearch.trim().toLowerCase();
    return q ? this.allClasses.filter(c => this.getClassLabelFn(c).toLowerCase().includes(q)) : this.allClasses;
  }

  toggleClass(id: string) {
    if (this.pickedClassIds.has(id)) this.pickedClassIds.delete(id);
    else this.pickedClassIds.add(id);
  }

  get allShownPicked(): boolean {
    const shown = this.filteredClasses;
    return shown.length > 0 && shown.every(c => this.pickedClassIds.has(c.id));
  }

  toggleAllShown() {
    const shown = this.filteredClasses;
    if (this.allShownPicked) shown.forEach(c => this.pickedClassIds.delete(c.id));
    else shown.forEach(c => this.pickedClassIds.add(c.id));
  }

  get canGenerate(): boolean {
    return !this.generating && (this.allWithStudents || this.pickedClassIds.size > 0);
  }

  get buttonLabel(): string {
    if (this.allWithStudents) return 'Generate for all classes';
    const n = this.pickedClassIds.size;
    return n ? `Generate for ${n} class${n === 1 ? '' : 'es'}` : 'Generate Fees';
  }

  count(status: string): number {
    return this.results?.filter(r => r.status === status).length ?? 0;
  }

  generate() {
    this.form.markAllAsTouched();
    if (!this.form.valid || !this.canGenerate) return;
    this.generating = true;
    this.results = null;
    this.http.post<GenericResponseInterface<ClassFeeGenerationResultInterface[]>>(
      `${environment.baseUrl}/Fee/GenerateFeesForClasses`,
      {
        schoolTermSessionId: this.form.controls.schoolTermSessionId.value,
        // An empty list means every class with students this session
        classIds: this.allWithStudents ? [] : [...this.pickedClassIds],
      },
      { withCredentials: true },
    ).subscribe({
      next: (res) => {
        this.generating = false;
        this.results = res.entity ?? [];
        const generated = this.count('Generated'), failed = this.count('Failed');
        if (failed > 0)
          this.toastService.openToast(`Fees generated for ${generated} class${generated === 1 ? '' : 'es'}; ${failed} failed`, NotificationTypeEnums.WARNING);
        else if (generated > 0)
          this.toastService.openToast(`Fees generated for ${generated} class${generated === 1 ? '' : 'es'}`, NotificationTypeEnums.SUCCESS);
        else
          this.toastService.openToast('No fees were generated. See the reasons below.', NotificationTypeEnums.WARNING);
      },
      error: () => (this.generating = false),
    });
  }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }
}
