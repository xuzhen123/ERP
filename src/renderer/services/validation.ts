export const isDateText = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

export const isTimeText = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export const isPhoneText = (value: string): boolean => !value || /^1[3-9]\d{9}$/.test(value);
