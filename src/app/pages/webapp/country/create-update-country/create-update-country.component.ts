import { Component, OnDestroy, OnInit } from '@angular/core';
import { BehaviorSubject, Observable, Subject, takeUntil } from 'rxjs';
import { CountryFacade } from '../../../../store/country/country.facade';
import {
    FormBuilder,
    FormControl,
    FormGroup,
    Validators,
} from '@angular/forms';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { DropdownListInterface, CountryFormInterface, CountryListInterface } from '../../../../types';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { ActivatedRoute, Router } from '@angular/router';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';

@Component({
    selector: 'app-create-update-country',
    templateUrl: './create-update-country.component.html',
    styleUrl: './create-update-country.component.scss',
})
export class CreateUpdateCountryComponent implements OnInit, OnDestroy {
    loading$: Observable<boolean>;
    error$: Observable<string | null>;
    countryById$: Observable<CountryListInterface | null>;
    dropdownLoading$: Observable<boolean>;

    formGroup: FormGroup<{
        name: FormControl;
        iso: FormControl;
        iso3: FormControl;
        dial: FormControl;
        currency: FormControl;
        currencyName: FormControl;
    }>;

    get formControl() {
        return this.formGroup.controls;
    }
    today = new Date();
    isEditMode = false;
    unsubscribe$ = new Subject<void>();

    constructor(
        private countryFacade: CountryFacade,
        private fb: FormBuilder,
        private sharedFacade: SharedFacade,
        private route: ActivatedRoute,
        private router: Router,
        private globalLoadingFacade: GlobalLoadingFacade
    ) {
        this.loading$ = this.countryFacade.loading$;
        this.error$ = this.countryFacade.error$;
        this.countryById$ = this.countryFacade.countryById$;
        this.dropdownLoading$ = this.sharedFacade.selectedLoading$;

        this.formGroup = this.fb.group({
            name: ['', [Validators.required, Validators.maxLength(255)]],
            iso: ['', [Validators.required, Validators.maxLength(2)]],
            iso3: ['', [Validators.required, Validators.maxLength(3)]],
            dial: ['', [Validators.required]],
            currency: ['', [Validators.required]],
            currencyName: ['', [Validators.required]],
        });
    }

    ngOnInit() {
        const countryId = this.route.snapshot.params['id'];
        if (countryId) {
            this.isEditMode = true;
            this.countryFacade.getCountryById(countryId);
            this.countryById$.pipe(takeUntil(this.unsubscribe$)).subscribe((data) => {
                if (data) {
                    this.formGroup.patchValue({
                        name: data.name,
                        iso: (data as any).iso,
                        iso3: (data as any).iso3,
                        dial: (data as any).dial,
                        currency: (data as any).currency,
                        currencyName: (data as any).currencyName,
                    });
                }
            });
        }

        this.countryFacade.createSuccess$
            .pipe(takeUntil(this.unsubscribe$))
            .subscribe((success) => {
                if (success && !this.isEditMode && this.formGroup.touched) {
                    this.router.navigate(['/app/country']);
                    this.globalLoadingFacade.globalSuccessShow('Country created successfully', 3000);
                }
            });
        this.countryFacade.updateSuccess$
            .pipe(takeUntil(this.unsubscribe$))
            .subscribe((success) => {
                if (success && this.isEditMode && this.formGroup.touched) {
                    this.router.navigate(['/app/country']);
                    this.globalLoadingFacade.globalSuccessShow('Country updated successfully', 3000);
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

        const formData = this.formGroup.value as CountryFormInterface;
        if (this.isEditMode) {
            this.countryFacade.updateCountry({
                ...formData,
                id: this.route.snapshot.params['id']
            });
        } else {
            this.countryFacade.createCountry(formData);
        }
    }

    ngOnDestroy(): void {
        this.unsubscribe$.next();
        this.unsubscribe$.complete();
    }
}
