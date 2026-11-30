import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { genderLabel, religionLabel, verificationStatusLabel, fullName } from '../../../../shared/record-details/formatters';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { FamilyFacade } from '../../../../store/family/family.facade';
import { FamilyListInterface } from '../../../../types';

@Component({
  selector: 'app-view-family',
  templateUrl: './view-family.component.html',
  styleUrls: ['./view-family.component.scss'],
})
export class ViewFamilyComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/family/edit/' + this.recordId; }
  detailNested = [{ name: 'nationality' }, { name: 'stateOfOrigin' }, { name: 'originLGA' }, { name: 'residentialState' }, { name: 'students' }];
  detailFields: RecordDetailField[] = [
    { label: 'Family No', path: 'familyNo' },
    { label: 'Name', path: 'lastName', format: (_, r) => fullName(r) },
    { label: 'Email', path: 'email' },
    { label: 'Phone', path: 'phoneNumber' },
    { label: 'Gender', path: 'gender', format: v => genderLabel(v) },
    { label: 'Religion', path: 'religion', format: v => religionLabel(v) },
    { label: 'Date of Birth', path: 'dateOfBirth', type: 'date' },
    { label: 'Status', path: 'status', format: v => verificationStatusLabel(v) },
    { label: 'Home Address', path: 'homeAddress' },
    { label: 'City', path: 'residentialCity' },
    { label: 'Residential State', path: 'residentialState.name' },
    { label: 'Nationality', path: 'nationality.name' },
    { label: 'State of Origin', path: 'stateOfOrigin.name' },
    { label: 'LGA of Origin', path: 'originLGA.name' },
    { label: 'Children', path: 'students', format: v => (v ?? []).map((s: any) => fullName(s)).filter(Boolean).join(', ') },
  ];

  family$: Observable<FamilyListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private familyFacade: FamilyFacade,
    private router: Router,
    private location: Location
  ) {
    this.family$ = this.familyFacade.familyById$;
  }

  ngOnInit() {
    const familyId = this.route.snapshot.params['id'];
    if (familyId) {
      this.familyFacade.getFamilyById(familyId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 