import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { NotifierModule } from 'angular-notifier';
import { MenuComponent } from './components/app/menu/menu.component';
import { ProfileDisplayComponent } from './components/users/profile-display/profile-display.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatSidenavModule, NotifierModule, MenuComponent, ProfileDisplayComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent {}
