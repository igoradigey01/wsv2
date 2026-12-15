import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ItemCardComponent } from './item-card.component';

describe('ItemCardComponent', () => {
  let component: ItemCardComponent;
  let fixture: ComponentFixture<ItemCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemCardComponent],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ItemCardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('открывает и закрывает справку', () => {
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      'button[aria-haspopup="dialog"]',
    ) as HTMLButtonElement;

    expect(trigger).toBeTruthy();

    trigger.click();
    fixture.detectChanges();

    expect(component.helpOpen()).toBe(true);

    const panel = fixture.nativeElement.querySelector('app-help-panel');

    expect(panel).toBeTruthy();

    (panel.querySelector('.help-panel__close') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.helpOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector('app-help-panel')).toBeNull();
  });
});
