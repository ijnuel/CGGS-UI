import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subject, filter, take, takeUntil } from 'rxjs';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ClassSubjectAssessmentFacade } from '../../../../store/class-subject-assessment/class-subject-assessment.facade';
import { ClassSubjectFacade } from '../../../../store/class-subject/class-subject.facade';
import { SchoolTermSessionFacade } from '../../../../store/school-term-session/school-term-session.facade';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { ClassSubjectAssessmentFormInterface, ClassSubjectAssessmentListInterface } from '../../../../types';

interface Option { value: string; description: string; }

@Component({
    selector: 'app-create-update-class-subject-assessment',
    templateUrl: './create-update-class-subject-assessment.component.html',
    styleUrl: './create-update-class-subject-assessment.component.scss',
})
export class CreateUpdateClassSubjectAssessmentComponent implements OnInit, OnDestroy {
    loading$: Observable<boolean>;
    classSubjectAssessmentById$: Observable<ClassSubjectAssessmentListInterface | null>;

    // The page used to be a scaffold with a single "Name" field, which the API could not save
    formGroup: FormGroup<{
        schoolTermSessionId: FormControl<string | null>;
        classSubjectId: FormControl<string | null>;
        assessmentType: FormControl<string | null>;
        scoreWeigth: FormControl<number | null>;
    }>;

    termOptions: Option[] = [];
    classSubjectOptions: Option[] = [];
    loadedTermId: string | null = null;

    get formControl() {
        return this.formGroup.controls;
    }
    isEditMode = false;
    unsubscribe$ = new Subject<void>();

    constructor(
        private classSubjectAssessmentFacade: ClassSubjectAssessmentFacade,
        private classSubjectFacade: ClassSubjectFacade,
        private schoolTermSessionFacade: SchoolTermSessionFacade,
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private globalLoadingFacade: GlobalLoadingFacade
    ) {
        this.loading$ = this.classSubjectAssessmentFacade.loading$;
        this.classSubjectAssessmentById$ = this.classSubjectAssessmentFacade.classSubjectAssessmentById$;
        this.formGroup = this.fb.group({
            schoolTermSessionId: ['', [Validators.required]],
            classSubjectId: ['', [Validators.required]],
            assessmentType: ['', [Validators.required, Validators.maxLength(255)]],
            scoreWeigth: [null as number | null, [Validators.required, Validators.min(1), Validators.max(100)]],
        });
    }

    ngOnInit() {
        this.schoolTermSessionFacade.getSchoolTermSessionAll({ nestedProperties: [{ name: 'session' }] });
        this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(terms => {
            this.termOptions = (terms ?? []).map(t => ({ value: t.id, description: `${t.session?.name ?? ''} ${t.termString ?? ''} Term`.trim() }));
            const current = (terms ?? []).find(t => t.isCurrent);
            if (!this.isEditMode && !this.formControl.schoolTermSessionId.value && current) {
                this.formControl.schoolTermSessionId.setValue(current.id);
            }
        });

        // Class subjects are per term, so load the selected term's list
        this.formControl.schoolTermSessionId.valueChanges.pipe(takeUntil(this.unsubscribe$)).subscribe(termId => this.loadClassSubjects(termId));
        this.classSubjectFacade.classSubjectAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(list => {
            this.classSubjectOptions = (list ?? [])
                .filter(cs => !this.loadedTermId || cs.schoolTermSessionId === this.loadedTermId)
                .map(cs => ({
                    value: cs.id,
                    description: [cs.class?.classLevel?.programmeType?.name, cs.class?.classLevel?.level, cs.class?.name, '—', cs.subject?.name].filter(Boolean).join(' '),
                }))
                .sort((a, b) => a.description.localeCompare(b.description, undefined, { numeric: true }));
        });

        const id = this.route.snapshot.params['id'];
        if (id) {
            this.isEditMode = true;
            this.classSubjectAssessmentFacade.getClassSubjectAssessmentById(id);
            this.classSubjectAssessmentById$.pipe(filter(d => !!d && d.id === id), take(1), takeUntil(this.unsubscribe$)).subscribe(data => {
                this.formGroup.patchValue({ classSubjectId: data!.classSubjectId, assessmentType: data!.assessmentType, scoreWeigth: data!.scoreWeigth });
                this.formControl.schoolTermSessionId.disable();
                this.formControl.classSubjectId.disable();
                // Find the subject's term so its label can be shown
                this.classSubjectFacade.getClassSubjectById(data!.classSubjectId);
                this.classSubjectFacade.classSubjectById$.pipe(filter(cs => !!cs && cs.id === data!.classSubjectId), take(1), takeUntil(this.unsubscribe$))
                    .subscribe(cs => this.formControl.schoolTermSessionId.setValue(cs!.schoolTermSessionId));
            });
        }

        this.classSubjectAssessmentFacade.createSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && !this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/class-subject-assessment']);
                this.globalLoadingFacade.globalSuccessShow('Class Subject Assessment created successfully', 3000);
            }
        });
        this.classSubjectAssessmentFacade.updateSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/class-subject-assessment']);
                this.globalLoadingFacade.globalSuccessShow('Class Subject Assessment updated successfully', 3000);
            }
        });
    }

    private loadClassSubjects(termId: string | null) {
        this.loadedTermId = termId;
        if (!this.isEditMode) this.formControl.classSubjectId.setValue('');
        if (!termId) { this.classSubjectOptions = []; return; }
        this.classSubjectFacade.getClassSubjectAll({
            nestedProperties: [{ name: 'subject' }, { name: 'class', innerNestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] }],
            queryProperties: [{ name: 'schoolTermSessionId', value: termId }],
        });
    }

    getErrorMessage(controlName: string): string | null {
        return getErrorMessageHelper(this.formGroup.get(controlName) as FormControl);
    }

    submit() {
        this.formGroup.markAllAsTouched();
        if (!this.formGroup.valid) return;

        const { schoolTermSessionId, ...formData } = this.formGroup.getRawValue();
        if (this.isEditMode) {
            this.classSubjectAssessmentFacade.updateClassSubjectAssessment({ ...formData, id: this.route.snapshot.params['id'] } as ClassSubjectAssessmentFormInterface);
        } else {
            this.classSubjectAssessmentFacade.createClassSubjectAssessment(formData as ClassSubjectAssessmentFormInterface);
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
