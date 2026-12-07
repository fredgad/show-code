import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LangEnum, LangTextI } from '@shared/interfaces';
import { AuthService, FontScaleService, LangService, SiteThemeService } from '@shared/services';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let menu: HTMLDetailsElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HeaderComponent, HttpClientTestingModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => false } },
        { provide: LangService, useValue: { getLang$i: signal(LangEnum.ENG), resolveText: (label: LangTextI) => label.ENG } },
        { provide: FontScaleService, useValue: { scale: 1, decrease: jest.fn(), increase: jest.fn() } }
      ]
    });

    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    menu = fixture.nativeElement.querySelector('details');
  });

  it('renders only the confirmed logo when the startup response arrives after a theme change', async () => {
    fixture.componentRef.setInput('layout', 'landing');
    fixture.detectChanges();
    const themes = TestBed.inject(SiteThemeService);
    const startup = themes.initialize();
    expect(themes.initialize()).toBe(startup);
    const pending = TestBed.inject(HttpTestingController).expectOne('/api/public/site-theme');
    const brand = fixture.nativeElement.querySelector('.brand-logo') as HTMLElement;
    expect(brand.querySelector('img')).toBeNull();
    expect(brand.textContent?.trim()).toBe('');
    expect(brand.getAttribute('aria-label')).toBe('Home');

    const defaultTheme = themes.theme();
    const wordmark = '/api/public/site-theme/logos/wildberries-wordmark.svg';
    themes.apply({ ...defaultTheme, id: 'wildberries', wordmarkPath: wordmark });
    pending.flush({ theme: defaultTheme });
    await startup;
    fixture.detectChanges();
    expect(brand.querySelector('img')?.getAttribute('src')).toBe(wordmark);
  });

  it('keeps the menu open for clicks inside and dismisses it for outside clicks', () => {
    menu.open = true;

    menu.querySelector('.font-buttons button')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(menu.open).toBe(true);

    fixture.nativeElement.querySelector('.brand').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(menu.open).toBe(false);

    menu.open = true;
    fixture.nativeElement.querySelector('.brand').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(menu.open).toBe(false);
  });

  it('returns focus to the toggle when Escape is pressed in the menu', () => {
    menu.open = true;
    const control = menu.querySelector<HTMLButtonElement>('.font-buttons button')!;
    control.focus();
    control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector('summary'));
  });
});
