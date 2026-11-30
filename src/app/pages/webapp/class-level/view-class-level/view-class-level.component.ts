import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ClassLevelFacade } from '../../../../store/class-level/class-level.facade';
import { ClassLevelListInterface } from '../../../../types';

@Component({
  selector: 'app-view-class-level',
  templateUrl: './view-class-level.component.html',
  styleUrls: ['./view-class-level.component.scss'],
})
export class ViewClassLevelComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/class-level/edit/' + this.recordId; }
  detailNested = [{ name: 'programmeType' }, { name: 'classes' }];
  detailFields: RecordDetailField[] = [
    { label: 'Programme Type', path: 'programmeType.name' },
    { label: 'Level', path: 'level', type: 'number' },
    { label: 'Promote All Students', path: 'promoteAll', type: 'boolean' },
    { label: 'Classes', path: 'classes', format: v => (v ?? []).map((c: any) => c.name).filter(Boolean).sort().join(', ') },
  ];

    classLevel$: Observable<ClassLevelListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private classLevelFacade: ClassLevelFacade,
    private router: Router,
    private location: Location
  ) {
    this.classLevel$ = this.classLevelFacade.classLevelById$;
  }

  ngOnInit() {
    const classLevelId = this.route.snapshot.params['id'];
    if (classLevelId) {
      this.classLevelFacade.getClassLevelById(classLevelId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 