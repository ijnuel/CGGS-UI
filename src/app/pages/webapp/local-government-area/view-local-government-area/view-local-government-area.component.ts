import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { LocalGovernmentAreaFacade } from '../../../../store/local-government-area/local-government-area.facade';
import { LocalGovernmentAreaListInterface } from '../../../../types';

@Component({
  selector: 'app-view-local-government-area',
  templateUrl: './view-local-government-area.component.html',
  styleUrls: ['./view-local-government-area.component.scss'],
})
export class ViewLocalGovernmentAreaComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/local-government-area/edit/' + this.recordId; }
  detailNested = [{ name: 'state' }];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'State', path: 'state.name' },
  ];

  localGovernmentArea$: Observable<LocalGovernmentAreaListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private localGovernmentAreaFacade: LocalGovernmentAreaFacade,
    private router: Router,
    private location: Location
  ) {
    this.localGovernmentArea$ = this.localGovernmentAreaFacade.localGovernmentAreaById$;
  }

  ngOnInit() {
    const localGovernmentAreaId = this.route.snapshot.params['id'];
    if (localGovernmentAreaId) {
      this.localGovernmentAreaFacade.getLocalGovernmentAreaById(localGovernmentAreaId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 