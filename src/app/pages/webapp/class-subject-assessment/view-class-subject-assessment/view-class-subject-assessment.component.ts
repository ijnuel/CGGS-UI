import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { className } from '../../../../shared/record-details/formatters';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ClassSubjectAssessmentFacade } from '../../../../store/class-subject-assessment/class-subject-assessment.facade';
import { ClassSubjectAssessmentListInterface } from '../../../../types';

@Component({
  selector: 'app-view-class-subject-assessment',
  templateUrl: './view-class-subject-assessment.component.html',
  styleUrls: ['./view-class-subject-assessment.component.scss'],
})
export class ViewClassSubjectAssessmentComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/class-subject-assessment/edit/' + this.recordId; }
  detailNested = [{ name: 'classSubject', innerNestedProperties: [{ name: 'subject' }, { name: 'class', innerNestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] }] }];
  detailFields: RecordDetailField[] = [
    { label: 'Assessment Type', path: 'assessmentType' },
    { label: 'Score Weight', path: 'scoreWeigth', type: 'number' },
    { label: 'Subject', path: 'classSubject.subject.name' },
    { label: 'Class', path: 'classSubject.class', format: v => className(v) },
  ];

  classSubjectAssessment$: Observable<ClassSubjectAssessmentListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private classSubjectAssessmentFacade: ClassSubjectAssessmentFacade,
    private router: Router,
    private location: Location
  ) {
    this.classSubjectAssessment$ = this.classSubjectAssessmentFacade.classSubjectAssessmentById$;
  }

  ngOnInit() {
    const classSubjectAssessmentId = this.route.snapshot.params['id'];
    if (classSubjectAssessmentId) {
      this.classSubjectAssessmentFacade.getClassSubjectAssessmentById(classSubjectAssessmentId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 