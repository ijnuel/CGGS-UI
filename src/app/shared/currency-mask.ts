import { NgxCurrencyConfig, NgxCurrencyInputMode } from 'ngx-currency';

/**
 * Amount inputs. Natural mode, so typing 30000 enters 30,000.00; ngx-currency's default
 * (financial) mode fills digits from the kobo, so the same keystrokes posted ₦300.00.
 */
export const AMOUNT_MASK: Partial<NgxCurrencyConfig> = {
  prefix: '', thousands: ',', decimal: '.', precision: 2, align: 'left', allowNegative: false, nullable: true,
  inputMode: NgxCurrencyInputMode.Natural,
};
