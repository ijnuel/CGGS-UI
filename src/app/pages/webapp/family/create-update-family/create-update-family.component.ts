import { Component, OnDestroy, OnInit } from '@angular/core';
import { BehaviorSubject, Observable, Subject, takeUntil } from 'rxjs';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { initUserProfileForm } from '../../../../services/helper.service';
import { getErrorMessageHelper } from '../../../../services/helper.service';
import { DropdownListInterface, FamilyListInterface } from '../../../../types';
import { SharedFacade } from '../../../../store/shared/shared.facade';
import { ActivatedRoute, Router } from '@angular/router';
import { GlobalLoadingFacade } from '../../../../store/global-loading/global-loading.facade';
import { FamilyFacade } from '../../../../store/family/family.facade';

@Component({
  selector: 'app-create-update-family',
  templateUrl: './create-update-family.component.html',
  styleUrl: './create-update-family.component.scss',
})
export class CreateUpdateFamilyComponent implements OnInit, OnDestroy {
  loading$: Observable<boolean>;
  error$: Observable<string | null>;
  familyById$: Observable<FamilyListInterface | null>;
  dropdownLoading$: Observable<boolean>;

  formGroup: FormGroup<{
    firstName: FormControl;
    lastName: FormControl;
    middleName: FormControl;
    dateOfBirth: FormControl;
    religion: FormControl;
    gender: FormControl;
    originLGAId: FormControl;
    stateOfOriginId: FormControl;
    nationalityId: FormControl;
    homeAddress: FormControl;
    residentialCity: FormControl;
    residentialStateId: FormControl;
    phoneNumber: FormControl;
    familyNo: FormControl;
    status: FormControl;
    email: FormControl;
  }>;

  get formControl() {
    return this.formGroup.controls;
  }
  today = new Date();
  isEditMode = false;
  unsubscribe$ = new Subject<void>(); selectedCountryStateList$ = new BehaviorSubject<
    DropdownListInterface[] | null
  >(null);
  selectedStateLgaList$ = new BehaviorSubject<DropdownListInterface[] | null>(
    null
  );


  genderList$: Observable<DropdownListInterface[] | null>;
  religionList$: Observable<DropdownListInterface[] | null>;
  countryList$: Observable<DropdownListInterface[] | null>;

  constructor(
    private fb: FormBuilder,
    private sharedFacade: SharedFacade,
    private route: ActivatedRoute,
    private router: Router,
    private globalLoadingFacade: GlobalLoadingFacade,
    private familyFacade: FamilyFacade,
  ) {
    this.loading$ = this.familyFacade.loading$;
    this.error$ = this.familyFacade.error$;
    this.familyById$ = this.familyFacade.familyById$;
    this.dropdownLoading$ = this.sharedFacade.selectedLoading$;
    this.genderList$ = this.sharedFacade.selectGenderList$;
    this.religionList$ = this.sharedFacade.selectReligionList$;
    this.countryList$ = this.sharedFacade.selectCountryList$;

    this.formGroup = this.fb.group({
      firstName: ['', [Validators.required, Validators.maxLength(255)]],
      lastName: ['', [Validators.required, Validators.maxLength(255)]],
      middleName: ['', [Validators.maxLength(255)]],
      dateOfBirth: [new Date(), [Validators.required]],
      phoneNumber: [''],
      email: ['', [Validators.email]],
      religion: [0, [Validators.required]],
      gender: ['', [Validators.required]],
      nationalityId: ['00000000-0000-0000-0000-000000000000', [Validators.required]],
      stateOfOriginId: ['00000000-0000-0000-0000-000000000000', [Validators.required]],
      originLGAId: ['00000000-0000-0000-0000-000000000000', [Validators.required]],
      homeAddress: [''],
      residentialStateId: ['00000000-0000-0000-0000-000000000000', [Validators.required]],
      residentialCity: [''],
      familyNo: [''],
      // Families an admin adds are already verified (the same as families created with a student)
      status: [1],
    });
  }

  ngOnInit() {
    initUserProfileForm(this.sharedFacade, this.formControl, this.unsubscribe$, this.selectedCountryStateList$, this.selectedStateLgaList$);
    const familyId = this.route.snapshot.params['id'];
    if (familyId) {
      this.isEditMode = true;
      this.familyFacade.getFamilyById(familyId);
      this.familyById$.pipe(takeUntil(this.unsubscribe$)).subscribe((data) => {
        if (data) {
          this.formGroup.patchValue({
            firstName: data.firstName,
            lastName: data.lastName,
            middleName: data.middleName,
            dateOfBirth: data.dateOfBirth,
            phoneNumber: data.phoneNumber,
            email: data.email,
            religion: data.religion,
            gender: data.gender,
            nationalityId: data.nationalityId,
            stateOfOriginId: data.stateOfOriginId,
            originLGAId: data.originLGAId,
            homeAddress: data.homeAddress,
            residentialStateId: data.residentialStateId,
            residentialCity: data.residentialCity,
            familyNo: data.familyNo,
            status: data.status,
          });
          // Older records have generated addresses like name@https://school.org; only check the
          // email if it is changed, so those records can still be saved
          const loadedEmail = data.email;
          this.formControl.email.setValidators(c => c.value && c.value !== loadedEmail ? Validators.email(c) : null);
          this.formControl.email.updateValueAndValidity({ emitEvent: false });
        }
      });
    }

    this.familyFacade.createSuccess$
      .pipe(takeUntil(this.unsubscribe$))
      .subscribe((success) => {
        if (success && !this.isEditMode && this.formGroup.touched) {
          this.router.navigate(['/app/family']);
          this.globalLoadingFacade.globalSuccessShow('Family created successfully', 3000);
        }
      });
    this.familyFacade.updateSuccess$
      .pipe(takeUntil(this.unsubscribe$))
      .subscribe((success) => {
        if (success && this.isEditMode && this.formGroup.touched) {
          this.router.navigate(['/app/family']);
          this.globalLoadingFacade.globalSuccessShow('Family updated successfully', 3000);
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

    const formData = this.formGroup.value as any;
    if (this.isEditMode) {
      this.familyFacade.updateFamily({
        ...formData,
        id: this.route.snapshot.params['id']
      });
    } else {
      this.familyFacade.createFamily(formData);
    }
  }

  ngOnDestroy(): void {
    this.unsubscribe$.next();
    this.unsubscribe$.complete();
  }
}
