import { Component, OnDestroy, OnInit } from '@angular/core';
import { BehaviorSubject, Observable, Subject, takeUntil } from 'rxjs';
import { StateFacade } from '../../../../store/state/state.facade';
import {
    FormBuilder,
    FormControl,
    FormGroup,
    Validators,
} from '@angular/forms';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { DropdownListInterface, StateFormInterface, StateListInterface } from '../../../../types';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';

@Component({
    selector: 'app-create-update-state',
    templateUrl: './create-update-state.component.html',
    styleUrl: './create-update-state.component.scss',
})
export class CreateUpdateStateComponent implements OnInit, OnDestroy {
    loading$: Observable<boolean>;
    error$: Observable<string | null>;
    stateById$: Observable<StateListInterface | null>;
    dropdownLoading$: Observable<boolean>;

    formGroup: FormGroup<{
        name: FormControl;
        countryId: FormControl;
    }>;

    get formControl() {
        return this.formGroup.controls;
    }
    today = new Date();
    isEditMode = false;
    // The form only had a Name field, so saving lost the parent and failed
    countryOptions: { value: string; description: string }[] = [];

    unsubscribe$ = new Subject<void>();

    constructor(
        private stateFacade: StateFacade,
        private fb: FormBuilder,
        private sharedFacade: SharedFacade,
        private route: ActivatedRoute,
        private router: Router,
        private globalLoadingFacade: GlobalLoadingFacade,
        private http: HttpClient
    ) {
        this.loading$ = this.stateFacade.loading$;
        this.error$ = this.stateFacade.error$;
        this.stateById$ = this.stateFacade.stateById$;
        this.dropdownLoading$ = this.sharedFacade.selectedLoading$;

        this.formGroup = this.fb.group({
            name: ['', [Validators.required, Validators.maxLength(255)]],
            countryId: ['', [Validators.required]],
        });
    }

    ngOnInit() {
        this.http.post<any>(`${environment.baseUrl}/Country/GetAll`, {}, { withCredentials: true }).subscribe(r => {
            const label = (x: any) => x.name;
            this.countryOptions = (r?.entity ?? []).map((x: any) => ({ value: x.id, description: label(x) ?? '' })).sort((a: any, b: any) => a.description.localeCompare(b.description));
        });
        const stateId = this.route.snapshot.params['id'];
        if (stateId) {
            this.isEditMode = true;
            this.stateFacade.getStateById(stateId);
            this.stateById$.pipe(takeUntil(this.unsubscribe$)).subscribe((data) => {
                if (data) {
                    this.formGroup.patchValue({
                        name: data.name,
                        countryId: (data as any).countryId,
                    });
                }
            });
        }

        this.stateFacade.createSuccess$
            .pipe(takeUntil(this.unsubscribe$))
            .subscribe((success) => {
                if (success && !this.isEditMode && this.formGroup.touched) {
                    this.router.navigate(['/app/state']);
                    this.globalLoadingFacade.globalSuccessShow('State created successfully', 3000);
                }
            });
        this.stateFacade.updateSuccess$
            .pipe(takeUntil(this.unsubscribe$))
            .subscribe((success) => {
                if (success && this.isEditMode && this.formGroup.touched) {
                    this.router.navigate(['/app/state']);
                    this.globalLoadingFacade.globalSuccessShow('State updated successfully', 3000);
                }
            });
    }

    getErrorMessage(controlName: string): string | null {
        const control = this.formGroup.get(controlName) as FormControl;
        return getErrorMessageHelper(control);
    }

    submit() {
        this.formGroup.markAllAsTouched();

        if (!this.formGroup.valid) return;

        const formData = this.formGroup.value as StateFormInterface;
        if (this.isEditMode) {
            this.stateFacade.updateState({
                ...formData,
                id: this.route.snapshot.params['id']
            });
        } else {
            this.stateFacade.createState(formData);
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
