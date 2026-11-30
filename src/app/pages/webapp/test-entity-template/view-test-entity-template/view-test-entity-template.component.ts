import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { TestEntityTemplateFacade } from '../../../../store/test-entity-template/test-entity-template.facade';
import { TestEntityTemplateListInterface } from '../../../../types';

@Component({
  selector: 'app-view-test-entity-template',
  templateUrl: './view-test-entity-template.component.html',
  styleUrls: ['./view-test-entity-template.component.scss'],
})
export class ViewTestEntityTemplateComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/test-entity-template/edit/' + this.recordId; }
  detailNested = [];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
  ];

  testEntityTemplate$: Observable<TestEntityTemplateListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private testEntityTemplateFacade: TestEntityTemplateFacade,
    private router: Router,
    private location: Location
  ) {
    this.testEntityTemplate$ = this.testEntityTemplateFacade.testEntityTemplateById$;
  }

  ngOnInit() {
    const testEntityTemplateId = this.route.snapshot.params['id'];
    if (testEntityTemplateId) {
      this.testEntityTemplateFacade.getTestEntityTemplateById(testEntityTemplateId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 