import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { SessionFacade } from '../../../../store/session/session.facade';
import { SessionListInterface } from '../../../../types';

@Component({
  selector: 'app-view-session',
  templateUrl: './view-session.component.html',
  styleUrls: ['./view-session.component.scss'],
})
export class ViewSessionComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/session/edit/' + this.recordId; }
  detailNested = [{ name: 'schoolTermSessions' }];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'Session No', path: 'sNo', type: 'number' },
    { label: 'Current', path: 'isCurrent', type: 'boolean' },
    { label: 'Terms', path: 'schoolTermSessions', format: v => (v ?? []).map((t: any) => t.termString).filter(Boolean).join(', ') },
  ];

  session$: Observable<SessionListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private sessionFacade: SessionFacade,
    private router: Router,
    private location: Location
  ) {
    this.session$ = this.sessionFacade.sessionById$;
  }

  ngOnInit() {
    const sessionId = this.route.snapshot.params['id'];
    if (sessionId) {
      this.sessionFacade.getSessionById(sessionId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 