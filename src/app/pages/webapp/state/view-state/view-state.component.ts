import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { StateFacade } from '../../../../store/state/state.facade';
import { StateListInterface } from '../../../../types';

@Component({
  selector: 'app-view-state',
  templateUrl: './view-state.component.html',
  styleUrls: ['./view-state.component.scss'],
})
export class ViewStateComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/state/edit/' + this.recordId; }
  detailNested = [{ name: 'country' }];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'Country', path: 'country.name' },
  ];

  state$: Observable<StateListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private stateFacade: StateFacade,
    private router: Router,
    private location: Location
  ) {
    this.state$ = this.stateFacade.stateById$;
  }

  ngOnInit() {
    const stateId = this.route.snapshot.params['id'];
    if (stateId) {
      this.stateFacade.getStateById(stateId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 