import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ProgrammeGradeRemarkFacade } from '../../../../store/programme-grade-remark/programme-grade-remark.facade';
import { ProgrammeGradeRemarkListInterface } from '../../../../types';

@Component({
  selector: 'app-view-programme-grade-remark',
  templateUrl: './view-programme-grade-remark.component.html',
  styleUrls: ['./view-programme-grade-remark.component.scss'],
})
export class ViewProgrammeGradeRemarkComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  editLink: string | null = null;
  detailNested = [{ name: 'programType' }];
  detailFields: RecordDetailField[] = [
    { label: 'Programme Type', path: 'programType.name' },
    { label: 'Grade', path: 'grade' },
    { label: 'Remark', path: 'remark' },
    { label: 'Minimum Score', path: 'minimumScore', type: 'number' },
    { label: 'Maximum Score', path: 'maximumScore', type: 'number' },
  ];

  programmeGradeRemark$: Observable<ProgrammeGradeRemarkListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private programmeGradeRemarkFacade: ProgrammeGradeRemarkFacade,
    private router: Router,
    private location: Location
  ) {
    this.programmeGradeRemark$ = this.programmeGradeRemarkFacade.programmeGradeRemarkById$;
  }

  ngOnInit() {
    const programmeGradeRemarkId = this.route.snapshot.params['id'];
    if (programmeGradeRemarkId) {
      this.programmeGradeRemarkFacade.getProgrammeGradeRemarkById(programmeGradeRemarkId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 