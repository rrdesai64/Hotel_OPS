import { Component, computed, effect, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/** Shows the first validation message for a control once the user has touched it or tried to submit. */
@Component({
  selector: 'app-field-error',
  template: `@if (message(); as text) {
    <div class="field-error" role="alert">{{ text }}</div>
  }`,
})
export class FieldError {
  readonly control = input.required<AbstractControl | null>();
  readonly label = input('This field');
  readonly patternMessage = input('Value is not in the expected format');

  private readonly tick = signal(0);

  constructor() {
    effect((onCleanup) => {
      const control = this.control();
      if (!control) {
        return;
      }
      const sub = control.events.subscribe(() => this.tick.update((n) => n + 1));
      onCleanup(() => sub.unsubscribe());
    });
  }

  readonly message = computed(() => {
    this.tick();
    const control = this.control();
    const errors = control?.errors;
    if (!control || !errors || !(control.touched || control.dirty)) {
      return null;
    }
    if (errors['server']) return String(errors['server']);
    if (errors['custom']) return String(errors['custom']);
    if (errors['required']) return `${this.label()} is required`;
    if (errors['email']) return 'Enter a valid email address';
    if (errors['pattern']) return this.patternMessage();
    if (errors['minlength']) return `${this.label()} must be at least ${errors['minlength'].requiredLength} characters`;
    if (errors['maxlength']) return `${this.label()} must be at most ${errors['maxlength'].requiredLength} characters`;
    if (errors['min']) return `${this.label()} must be at least ${errors['min'].min}`;
    if (errors['max']) return `${this.label()} must be at most ${errors['max'].max}`;
    return 'Value is not valid';
  });
}
