import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LangService, SiteThemeService } from '@shared/services';

@Component({
  selector: 'org-logo',
  standalone: true,
  templateUrl: './logo.component.html',
  styleUrl: './logo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogoComponent {
  private router = inject(Router);
  public langService = inject(LangService);
  readonly siteTheme = inject(SiteThemeService);
  
  @Input() public linkToMain: boolean = false;
  @Input() public isTitle: boolean = true;
   
  public goToMain(): void {
    this.router.navigateByUrl('/');
  }
}
