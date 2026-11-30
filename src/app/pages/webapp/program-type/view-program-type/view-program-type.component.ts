import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ProgramTypeFacade } from '../../../../store/program-type/program-type.facade';
import { ProgramTypeListInterface } from '../../../../types';

@Component({
  selector: 'app-view-program-type',
  templateUrl: './view-program-type.component.html',
  styleUrls: ['./view-program-type.component.scss'],
})
export class ViewProgramTypeComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  editLink: string | null = null;
  detailNested = [{ name: 'classLevels' }];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'Level', path: 'level', type: 'number' },
    { label: 'Average Promotion Score', path: 'averagePromotionScore', type: 'number' },
    { label: 'Class Levels', path: 'classLevels', format: v => (v ?? []).map((c: any) => c.level).sort((a: number, b: number) => a - b).join(', ') },
  ];

  programType$: Observable<ProgramTypeListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private programTypeFacade: ProgramTypeFacade,
    private router: Router,
    private location: Location
  ) {
    this.programType$ = this.programTypeFacade.programTypeById$;
  }

  ngOnInit() {
    const programTypeId = this.route.snapshot.params['id'];
    if (programTypeId) {
      this.programTypeFacade.getProgramTypeById(programTypeId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 