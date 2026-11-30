import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subject, combineLatest, filter, take, takeUntil } from 'rxjs';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ClassSubjectFacade } from '../../../../store/class-subject/class-subject.facade';
import { SchoolTermSessionFacade } from '../../../../store/school-term-session/school-term-session.facade';
import { ClassFacade } from '../../../../store/class/class.facade';
import { SubjectFacade } from '../../../../store/subject/subject.facade';
import { StaffFacade } from '../../../../store/staff/staff.facade';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { ClassSubjectFormInterface, ClassSubjectListInterface } from '../../../../types';

interface Option { value: string; description: string; }

@Component({
    selector: 'app-create-update-class-subject',
    templateUrl: './create-update-class-subject.component.html',
    styleUrl: './create-update-class-subject.component.scss',
})
export class CreateUpdateClassSubjectComponent implements OnInit, OnDestroy {
    loading$: Observable<boolean>;
    classSubjectById$: Observable<ClassSubjectListInterface | null>;

    // The page used to be a scaffold with a single "Name" field, which the API could not save
    formGroup: FormGroup<{
        schoolTermSessionId: FormControl<string | null>;
        classId: FormControl<string | null>;
        subjectId: FormControl<string | null>;
        staffId: FormControl<string | null>;
    }>;

    termOptions: Option[] = [];
    classOptions: Option[] = [];
    subjectOptions: Option[] = [];
    staffOptions: Option[] = [];

    get formControl() {
        return this.formGroup.controls;
    }
    isEditMode = false;
    unsubscribe$ = new Subject<void>();

    constructor(
        private classSubjectFacade: ClassSubjectFacade,
        private schoolTermSessionFacade: SchoolTermSessionFacade,
        private classFacade: ClassFacade,
        private subjectFacade: SubjectFacade,
        private staffFacade: StaffFacade,
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private globalLoadingFacade: GlobalLoadingFacade
    ) {
        this.loading$ = this.classSubjectFacade.loading$;
        this.classSubjectById$ = this.classSubjectFacade.classSubjectById$;
        this.formGroup = this.fb.group({
            schoolTermSessionId: ['', [Validators.required]],
            classId: ['', [Validators.required]],
            subjectId: ['', [Validators.required]],
            staffId: [null as string | null],
        });
    }

    ngOnInit() {
        this.schoolTermSessionFacade.getSchoolTermSessionAll({ nestedProperties: [{ name: 'session' }] });
        this.classFacade.getClassAll({ nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] });
        this.subjectFacade.getSubjectAll();
        this.staffFacade.getStaffAll();

        this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(terms => {
            this.termOptions = (terms ?? []).map(t => ({ value: t.id, description: `${t.session?.name ?? ''} ${t.termString ?? ''} Term`.trim() }));
            const current = (terms ?? []).find(t => t.isCurrent);
            if (!this.isEditMode && !this.formControl.schoolTermSessionId.value && current) {
                this.formControl.schoolTermSessionId.setValue(current.id);
            }
        });
        this.classFacade.classAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(classes => {
            this.classOptions = (classes ?? [])
                .map(c => ({ value: c.id, description: [c.classLevel?.programmeType?.name, c.classLevel?.level, c.name].filter(Boolean).join(' ') }))
                .sort((a, b) => a.description.localeCompare(b.description, undefined, { numeric: true }));
        });
        this.subjectFacade.subjectAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(subjects => {
            this.subjectOptions = (subjects ?? []).map(s => ({ value: s.id, description: s.name ?? '' })).sort((a, b) => a.description.localeCompare(b.description));
        });
        this.staffFacade.staffAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(staff => {
            this.staffOptions = (staff ?? []).map(s => ({ value: s.id, description: [s.firstName, s.lastName].filter(Boolean).join(' ') }));
        });

        const classSubjectId = this.route.snapshot.params['id'];
        if (classSubjectId) {
            this.isEditMode = true;
            this.classSubjectFacade.getClassSubjectById(classSubjectId);
            this.classSubjectById$.pipe(filter(d => !!d && d.id === classSubjectId), take(1), takeUntil(this.unsubscribe$)).subscribe(data => {
                this.formGroup.patchValue({
                    schoolTermSessionId: data!.schoolTermSessionId,
                    classId: data!.classId,
                    subjectId: data!.subjectId,
                    staffId: data!.staffId ?? null,
                });
                // Moving a subject to another class or term would orphan its scores; create a new one instead
                this.formControl.schoolTermSessionId.disable();
                this.formControl.classId.disable();
            });
        }

        this.classSubjectFacade.createSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && !this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/class-subject']);
                this.globalLoadingFacade.globalSuccessShow('Class Subject created successfully', 3000);
            }
        });
        this.classSubjectFacade.updateSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/class-subject']);
                this.globalLoadingFacade.globalSuccessShow('Class Subject updated successfully', 3000);
            }
        });
    }

    getErrorMessage(controlName: string): string | null {
        return getErrorMessageHelper(this.formGroup.get(controlName) as FormControl);
    }

    submit() {
        this.formGroup.markAllAsTouched();
        if (!this.formGroup.valid) return;

        const formData = this.formGroup.getRawValue() as unknown as ClassSubjectFormInterface;
        if (this.isEditMode) {
            this.classSubjectFacade.updateClassSubject({ ...formData, id: this.route.snapshot.params['id'] });
        } else {
            this.classSubjectFacade.createClassSubject(formData);
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
