import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SchoolTermSessionFacade } from '../../../../store/school-term-session/school-term-session.facade';
import { SchoolTermSessionListInterface } from '../../../../types';

@Component({
  selector: 'app-view-school-term-session',
  templateUrl: './view-school-term-session.component.html',
  styleUrls: ['./view-school-term-session.component.scss'],
})
export class ViewSchoolTermSessionComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/school-term-session/edit/' + this.recordId; }
  detailNested = [{ name: 'session' }];
  detailFields: RecordDetailField[] = [
    { label: 'Session', path: 'session.name' },
    { label: 'Term', path: 'termString' },
    { label: 'Start Date', path: 'termStartDate', type: 'date' },
    { label: 'End Date', path: 'termEndDate', type: 'date' },
    { label: 'Days Opened', path: 'noOfOpenedDays', type: 'number' },
    { label: 'Current', path: 'isCurrent', type: 'boolean' },
  ];

  schoolTermSession$: Observable<SchoolTermSessionListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private schoolTermSessionFacade: SchoolTermSessionFacade,
    private router: Router,
    private location: Location
  ) {
    this.schoolTermSession$ = this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(
      map(items => items?.[0] ?? null)
    );
  }

  ngOnInit() {
    const schoolTermSessionId = this.route.snapshot.params['id'];
    if (schoolTermSessionId) {
      this.schoolTermSessionFacade.getSchoolTermSessionAll({
        queryProperties: [{ name: 'id', value: schoolTermSessionId }],
        nestedProperties: [{ name: 'session' }]
      });
    }
  }

  goBack(): void {
    this.location.back();
  }
} 