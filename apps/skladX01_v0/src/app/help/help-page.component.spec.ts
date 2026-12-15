import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HelpPageComponent } from './help-page.component';

describe('HelpPageComponent', () => {
  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      imports: [HelpPageComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => localStorage.clear());

  it('показывает раздел «Голосовой ввод»', () => {
    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Голосовой ввод');
    expect(text).toContain('Накладная клиента');
    expect(text).toContain('Приход от поставщика');
  });

  it('показывает выбранный режим', () => {
    localStorage.setItem('x01.voice-mode', 'server');

    const fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('X-01 Whisper (локально)');
  });
});
