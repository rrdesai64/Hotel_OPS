import { Component, computed, input } from '@angular/core';
import { label } from '../core/models';

@Component({
  selector: 'app-status-chip',
  template: `<span class="chip" [class]="css()"><i aria-hidden="true"></i>{{ text() }}</span>`,
})
export class StatusChip {
  readonly value = input.required<string>();
  readonly text = computed(() => label(this.value()));
  readonly css = computed(() => 'status-' + this.value().toLowerCase().replace(/_/g, '-'));
}
