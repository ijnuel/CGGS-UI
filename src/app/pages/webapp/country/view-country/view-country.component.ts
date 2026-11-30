import { RecordDetailField } from '../../../../shared/record-details/record-details.component';
import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { CountryFacade } from '../../../../store/country/country.facade';
import { CountryListInterface } from '../../../../types';

@Component({
  selector: 'app-view-country',
  templateUrl: './view-country.component.html',
  styleUrls: ['./view-country.component.scss'],
})
export class ViewCountryComponent implements OnInit {
  get recordId(): string { return this.route.snapshot.params['id']; }
  get editLink(): string { return '/app/country/edit/' + this.recordId; }
  detailNested = [];
  detailFields: RecordDetailField[] = [
    { label: 'Name', path: 'name' },
    { label: 'ISO', path: 'iso' },
    { label: 'ISO3', path: 'iso3' },
    { label: 'Dial Code', path: 'dial' },
    { label: 'Currency', path: 'currency' },
    { label: 'Currency Name', path: 'currencyName' },
  ];

  country$: Observable<CountryListInterface | null>;

  constructor(
    private route: ActivatedRoute,
    private countryFacade: CountryFacade,
    private router: Router,
    private location: Location
  ) {
    this.country$ = this.countryFacade.countryById$;
  }

  ngOnInit() {
    const countryId = this.route.snapshot.params['id'];
    if (countryId) {
      this.countryFacade.getCountryById(countryId);
    }
  }

  goBack(): void {
    this.location.back();
  }
} 