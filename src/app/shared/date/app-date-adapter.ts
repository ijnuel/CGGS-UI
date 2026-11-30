import { Injectable, Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_FORMATS, MAT_NATIVE_DATE_FORMATS, NativeDateAdapter } from '@angular/material/core';

/**
 * Native date adapter that reads typed dates in the same day/month order it displays them.
 * The stock NativeDateAdapter displays with the locale (en-GB: 07/09/2026) but parses with
 * Date.parse, which is month-first, so typing a date exactly as shown saved a different day.
 */
@Injectable()
export class AppDateAdapter extends NativeDateAdapter {
  private dayFirst?: boolean;

  override parse(value: any, parseFormat?: any): Date | null {
    if (typeof value === 'string') {
      const m = value.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/);
      if (m) {
        const [a, b] = [+m[1], +m[2]];
        const [day, month] = this.isDayFirst() ? [a, b] : [b, a];
        let year = +m[3];
        if (year < 100) year += 2000;
        const date = new Date(year, month - 1, day);
        // Reject impossible dates such as 31/02 instead of rolling them into the next month
        return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }

  private isDayFirst(): boolean {
    if (this.dayFirst === undefined) {
      const parts = new Intl.DateTimeFormat(this.locale).formatToParts(new Date(2000, 10, 22));
      this.dayFirst = parts.findIndex(p => p.type === 'day') < parts.findIndex(p => p.type === 'month');
    }
    return this.dayFirst;
  }
}

/** Drop-in replacement for provideNativeDateAdapter() */
export function provideAppDateAdapter(): Provider[] {
  return [
    { provide: DateAdapter, useClass: AppDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: MAT_NATIVE_DATE_FORMATS },
  ];
}
