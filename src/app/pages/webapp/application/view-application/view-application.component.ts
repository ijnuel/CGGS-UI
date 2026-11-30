import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { genderLabel, religionLabel, fullName } from '../../../../shared/record-details/formatters';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ApplicationFacade } from '../../../../store/application/application.facade';
import { ApplicationListInterface } from '../../../../types';

@Component({
  selector: 'app-view-application',
  templateUrl: './view-application.component.html',
  styleUrls: ['./view-application.component.scss'],
})
export class ViewApplicationComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/application/edit/' + this.recordId; }
  detailNested = [{ name: 'nationality' }, { name: 'stateOfOrigin' }, { name: 'originLGA' }, { name: 'residentialState' }, { name: 'family' }, { name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }];
  detailFields: RecordDetailField[] = [
    { label: 'Applicant', path: 'lastName', format: (_, r) => fullName(r) },
    { label: 'Class Applied For', path: 'classLevel', format: v => v ? [v.programmeType?.name, v.level].filter(Boolean).join(' ') : null },
    { label: 'Gender', path: 'gender', format: v => genderLabel(v) },
    { label: 'Religion', path: 'religion', format: v => religionLabel(v) },
    { label: 'Date of Birth', path: 'dateOfBirth', type: 'date' },
    { label: 'Phone', path: 'phoneNumber' },
    { label: 'Family', path: 'family', format: v => fullName(v) },
    { label: 'Family Email', path: 'family.email' },
    { label: 'Home Address', path: 'homeAddress' },
    { label: 'City', path: 'residentialCity' },
    { label: 'Residential State', path: 'residentialState.name' },
    { label: 'Nationality', path: 'nationality.name' },
    { label: 'State of Origin', path: 'stateOfOrigin.name' },
    { label: 'LGA of Origin', path: 'originLGA.name' },
  ];

  application$: Observable<ApplicationListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private applicationFacade: ApplicationFacade,
    private router: Router,
    private location: Location
  ) {
    this.application$ = this.applicationFacade.applicationById$;
  }

  ngOnInit() {
    const applicationId = this.route.snapshot.params['id'];
    if (applicationId) {
      this.applicationFacade.getApplicationById(applicationId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 