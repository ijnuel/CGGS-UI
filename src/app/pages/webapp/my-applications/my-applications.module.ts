import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { SharedModule } from '../../../shared/shared.module';
import { provideAppDateAdapter } from '../../../shared/date/app-date-adapter';
import { MyApplicationsComponent } from './my-applications.component';

const routes: Routes = [{ path: '', component: MyApplicationsComponent }];

@NgModule({
  declarations: [MyApplicationsComponent],
  imports: [CommonModule, RouterModule.forChild(routes), ReactiveFormsModule, MatDatepickerModule, SharedModule],
  providers: [provideAppDateAdapter()],
})
export class MyApplicationsModule {}
