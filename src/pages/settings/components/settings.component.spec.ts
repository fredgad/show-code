import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  it('opens the four settings sections in the same order as the app', () => {
    TestBed.configureTestingModule({ imports: [SettingsComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    const links: NodeListOf<HTMLAnchorElement> = fixture.nativeElement.querySelectorAll('.sections a');
    expect(Array.from(links, link => link.getAttribute('href'))).toEqual([
      '/profile', '/recording', '/permissions', '/emergency-launch'
    ]);
  });
});
