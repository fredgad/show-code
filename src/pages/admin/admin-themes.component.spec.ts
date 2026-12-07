import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LangService, SiteThemeService } from '@shared/services';
import { AdminThemesComponent } from './admin-themes.component';

describe('Saving the site theme', () => {
  it('hides the previous brand until confirmation and restores it if saving fails', async () => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: LangService, useValue: {} }],
    });
    const page = TestBed.runInInjectionContext(() => new AdminThemesComponent());
    const themes = TestBed.inject(SiteThemeService);
    const http = TestBed.inject(HttpTestingController);
    const original = themes.theme();
    const selected = { ...original, id: 'wildberries', logoPath: '/api/public/site-theme/logos/wildberries.svg' };
    const load = page.load();
    http.expectOne('/api/admin/themes').flush({ activeTheme: original, themes: [original, selected] });
    await load;

    page.select(selected.id);
    const failed = page.save(new Event('submit'));
    expect(themes.brandReady()).toBe(false);
    http.expectOne({ method: 'PUT', url: '/api/admin/themes' }).flush({}, { status: 503, statusText: 'Unavailable' });
    await failed;
    expect(themes.brandReady()).toBe(true);
    expect(themes.theme().id).toBe(original.id);

    const retry = page.save(new Event('submit'));
    expect(themes.brandReady()).toBe(false);
    http.expectOne({ method: 'PUT', url: '/api/admin/themes' }).flush({ theme: selected });
    await retry;
    expect(themes.brandReady()).toBe(true);
    expect(themes.logoPath()).toBe(selected.logoPath);
    http.verify();
  });
});
