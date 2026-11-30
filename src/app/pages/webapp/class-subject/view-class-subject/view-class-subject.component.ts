import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { className, fullName } from '../../../../shared/record-details/formatters';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ClassSubjectFacade } from '../../../../store/class-subject/class-subject.facade';
import { ClassSubjectListInterface } from '../../../../types';

@Component({
  selector: 'app-view-class-subject',
  templateUrl: './view-class-subject.component.html',
  styleUrls: ['./view-class-subject.component.scss'],
})
export class ViewClassSubjectComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/class-subject/edit/' + this.recordId; }
  detailNested = [{ name: 'subject' }, { name: 'staff' }, { name: 'class', innerNestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] }, { name: 'schoolTermSession', innerNestedProperties: [{ name: 'session' }] }, { name: 'classSubjectAssessments' }];
  detailFields: RecordDetailField[] = [
    { label: 'Subject', path: 'subject.name' },
    { label: 'Class', path: 'class', format: v => className(v) },
    { label: 'Term', path: 'schoolTermSession', format: v => v ? `${v.session?.name ?? ''} ${v.termString ?? ''} Term`.trim() : null },
    { label: 'Subject Teacher', path: 'staff', format: v => fullName(v) },
    { label: 'Assessments', path: 'classSubjectAssessments', format: v => (v ?? []).map((a: any) => `${a.assessmentType} (${a.scoreWeigth})`).join(', ') },
  ];

  classSubject$: Observable<ClassSubjectListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private classSubjectFacade: ClassSubjectFacade,
    private router: Router,
    private location: Location
  ) {
    this.classSubject$ = this.classSubjectFacade.classSubjectById$;
  }

  ngOnInit() {
    const classSubjectId = this.route.snapshot.params['id'];
    if (classSubjectId) {
      this.classSubjectFacade.getClassSubjectById(classSubjectId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 