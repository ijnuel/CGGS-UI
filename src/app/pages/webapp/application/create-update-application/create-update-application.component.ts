import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subject, filter, take, takeUntil } from 'rxjs';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationFacade } from '../../../../store/application/application.facade';
import { FamilyFacade } from '../../../../store/family/family.facade';
import { ClassLevelFacade } from '../../../../store/class-level/class-level.facade';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { ApplicationListInterface, DropdownListInterface, FamilyListInterface } from '../../../../types';

interface Option { value: string; description: string; }

@Component({
    selector: 'app-create-update-application',
    templateUrl: './create-update-application.component.html',
    styleUrl: './create-update-application.component.scss',
})
export class CreateUpdateApplicationComponent implements OnInit, OnDestroy {
    loading$: Observable<boolean>;
    genderList$: Observable<DropdownListInterface[] | null>;
    religionList$: Observable<DropdownListInterface[] | null>;

    // The page used to be a scaffold with a single "Name" field, which the API could not save
    formGroup = this.fb.group({
        familyId: ['', Validators.required],
        classLevelId: ['', Validators.required],
        firstName: ['', [Validators.required, Validators.maxLength(255)]],
        lastName: ['', [Validators.required, Validators.maxLength(255)]],
        middleName: ['', [Validators.maxLength(255)]],
        gender: [null as number | null, Validators.required],
        religion: [null as number | null, Validators.required],
        dateOfBirth: [null as Date | null, Validators.required],
        phoneNumber: [''],
    });

    familyOptions: Option[] = [];
    classLevelOptions: Option[] = [];
    private families: FamilyListInterface[] = [];
    private existing: ApplicationListInterface | null = null;
    today = new Date();
    isEditMode = false;
    unsubscribe$ = new Subject<void>();

    get formControl() { return this.formGroup.controls; }

    constructor(
        private applicationFacade: ApplicationFacade,
        private familyFacade: FamilyFacade,
        private classLevelFacade: ClassLevelFacade,
        private sharedFacade: SharedFacade,
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private globalLoadingFacade: GlobalLoadingFacade
    ) {
        this.loading$ = this.applicationFacade.loading$;
        this.genderList$ = this.sharedFacade.selectGenderList$;
        this.religionList$ = this.sharedFacade.selectReligionList$;
    }

    ngOnInit() {
        this.sharedFacade.getGenderList();
        this.sharedFacade.getReligionList();
        this.familyFacade.getFamilyAll();
        this.classLevelFacade.getClassLevelAll({ nestedProperties: [{ name: 'programmeType' }] });

        this.familyFacade.familyAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(list => {
            this.families = list ?? [];
            this.familyOptions = this.families
                .map(f => ({ value: f.id, description: [[f.firstName, f.lastName].filter(Boolean).join(' '), f.familyNo].filter(Boolean).join(' - ') }))
                .sort((a, b) => a.description.localeCompare(b.description));
        });
        this.classLevelFacade.classLevelAll$.pipe(takeUntil(this.unsubscribe$)).subscribe(list => {
            this.classLevelOptions = (list ?? [])
                .map(l => ({ value: l.id, description: [l.programmeType?.name ?? l.name, l.level].filter(x => x !== undefined && x !== null && x !== '').join(' ') }))
                .sort((a, b) => a.description.localeCompare(b.description, undefined, { numeric: true }));
        });

        const id = this.route.snapshot.params['id'];
        if (id) {
            this.isEditMode = true;
            this.applicationFacade.getApplicationById(id);
            this.applicationFacade.applicationById$.pipe(filter(d => !!d && d.id === id), take(1), takeUntil(this.unsubscribe$)).subscribe(data => {
                this.existing = data;
                this.formGroup.patchValue({
                    familyId: data!.familyId, classLevelId: (data as any).classLevelId ?? data!.classLevel?.id ?? '',
                    firstName: data!.firstName ?? '', lastName: data!.lastName ?? '', middleName: data!.middleName ?? '',
                    gender: data!.gender, religion: data!.religion, dateOfBirth: data!.dateOfBirth, phoneNumber: data!.phoneNumber ?? '',
                });
            });
        }

        this.applicationFacade.createSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && !this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/application']);
                this.globalLoadingFacade.globalSuccessShow('Application created successfully', 3000);
            }
        });
        this.applicationFacade.updateSuccess$.pipe(takeUntil(this.unsubscribe$)).subscribe(success => {
            if (success && this.isEditMode && this.formGroup.touched) {
                this.router.navigate(['/app/application']);
                this.globalLoadingFacade.globalSuccessShow('Application updated successfully', 3000);
            }
        });
    }

    getErrorMessage(controlName: string): string | null {
        return getErrorMessageHelper(this.formGroup.get(controlName) as FormControl);
    }

    submit() {
        this.formGroup.markAllAsTouched();
        if (!this.formGroup.valid) return;
        const v = this.formGroup.getRawValue();
        // Address and origin come from the family (or stay as they were on an existing application)
        const family = this.families.find(f => f.id === v.familyId);
        const source: any = this.existing && this.existing.familyId === v.familyId ? this.existing : family;
        const payload: any = {
            ...v,
            phoneNumber: v.phoneNumber || family?.phoneNumber || '',
            nationalityId: source?.nationalityId, stateOfOriginId: source?.stateOfOriginId, originLGAId: source?.originLGAId,
            residentialStateId: source?.residentialStateId, homeAddress: source?.homeAddress ?? '', residentialCity: source?.residentialCity ?? '',
            status: (this.existing as any)?.status ?? 0,
        };
        if (this.isEditMode) {
            this.applicationFacade.updateApplication({ ...payload, id: this.route.snapshot.params['id'] });
        } else {
            this.applicationFacade.createApplication(payload);
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
