import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { subjectTypeLabel } from '../../../../shared/record-details/formatters';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { SubjectFacade } from '../../../../store/subject/subject.facade';
import { SubjectListInterface } from '../../../../types';

@Component({
  selector: 'app-view-subject',
  templateUrl: './view-subject.component.html',
  styleUrls: ['./view-subject.component.scss'],
})
export class ViewSubjectComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/subject/edit/' + this.recordId; }
  detailNested = [];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'Subject Type', path: 'subjectType', format: v => subjectTypeLabel(v) },
  ];

  subject$: Observable<SubjectListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private subjectFacade: SubjectFacade,
    private router: Router,
    private location: Location
  ) {
    this.subject$ = this.subjectFacade.subjectById$;
  }

  ngOnInit() {
    const subjectId = this.route.snapshot.params['id'];
    if (subjectId) {
      this.subjectFacade.getSubjectById(subjectId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 