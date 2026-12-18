import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeader } from '../ui/page-header';

@Component({
  selector: 'app-not-found',
  imports: [PageHeader, RouterLink],
  template: `
    <app-page-header title="Page not found" subtitle="The address does not match any page in this app." />
    <a class="btn btn-primary" routerLink="/dashboard">Open the dashboard</a>
  `,
})
export class NotFound {}
