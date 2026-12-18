import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ApiError } from '../core/api';

/** Like Validators.required, but whitespace-only text counts as empty (the API rejects it too). */
export const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  return typeof value === 'string' && value.trim().length === 0 ? { required: true } : null;
};

/**
 * Puts the API's per-field messages onto the matching form controls.
 * Returns the message to show above the form when the error is not about one specific field.
 */
export function applyServerErrors(form: FormGroup, error: ApiError): string | null {
  let placed = 0;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const control = form.get(field);
    if (control) {
      control.setErrors({ server: message });
      control.markAsTouched();
      placed++;
    }
  }
  return placed === 0 || Object.keys(error.fieldErrors).length > placed ? error.message : null;
}

export const formatId = (value: string | null): number | null => {
  const n = Number(value);
  return value !== null && value !== '' && Number.isInteger(n) ? n : null;
};
