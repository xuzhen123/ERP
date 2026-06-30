import { isDateText, isPhoneText, isTimeText } from '../services/validation';

describe('validation helpers', () => {
  it('validates date, time and phone formats', () => {
    expect(isDateText('2026-06-30')).toBe(true);
    expect(isDateText('2026/06/30')).toBe(false);
    expect(isTimeText('09:30')).toBe(true);
    expect(isTimeText('25:00')).toBe(false);
    expect(isPhoneText('13900000000')).toBe(true);
    expect(isPhoneText('123')).toBe(false);
  });
});
