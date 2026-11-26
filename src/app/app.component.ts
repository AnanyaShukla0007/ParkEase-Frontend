import { Component, OnInit } from '@angular/core';
import { environment } from '../environments/environment';

// Free Render services sleep when idle; ping them all on page load so they wake together.
const SERVICE_URLS = [
  'https://parkease-api-gateway-aigx.onrender.com/',
  'https://parkease-auth-service-1tz8.onrender.com/',
  'https://parkease-parkinglot-6d7g.onrender.com/',
  'https://parkease-spot-iafd.onrender.com/',
  'https://parkease-booking-rcdk.onrender.com/',
  'https://parkease-payment-pr9p.onrender.com/',
  'https://parkease-vehicle-g1is.onrender.com/',
  'https://parkease-notification-4gye.onrender.com/',
  'https://parkease-analytics-1yh8.onrender.com/'
];

@Component({
  selector: 'app-root',
  template: `
    <router-outlet></router-outlet>
    <app-toast-container></app-toast-container>
    <app-confirm-dialog></app-confirm-dialog>

    <div class="pe-wake" *ngIf="waking">
      <div class="pe-wake-card">
        <div class="pe-wake-spinner"></div>
        <h2>Waking up ParkEase servers…</h2>
        <p>Our free servers sleep when nobody is using them.<br>This takes about a minute the first time — please wait.</p>
        <div class="pe-wake-time">{{ seconds }}s</div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; }
    .pe-wake { position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center; justify-content: center;
      background: rgba(8, 12, 28, .88); backdrop-filter: blur(6px); }
    .pe-wake-card { text-align: center; color: #f4ecd8; padding: 36px 40px; border-radius: 18px; max-width: 420px;
      background: #111a33; border: 1px solid rgba(255, 216, 77, .35); font-family: 'IBM Plex Sans', sans-serif; }
    .pe-wake-card h2 { font-family: Fraunces, serif; margin: 18px 0 8px; font-size: 1.4rem; }
    .pe-wake-card p { color: #8a9bc0; font-size: .9rem; line-height: 1.5; margin: 0; }
    .pe-wake-time { margin-top: 14px; font-family: 'JetBrains Mono', monospace; color: #ffd84d; }
    .pe-wake-spinner { width: 46px; height: 46px; margin: 0 auto; border-radius: 50%;
      border: 4px solid rgba(255, 216, 77, .2); border-top-color: #ffd84d; animation: pe-spin 1s linear infinite; }
    @keyframes pe-spin { to { transform: rotate(360deg); } }
  `]
})
export class AppComponent implements OnInit {
  waking = false;
  seconds = 0;

  async ngOnInit(): Promise<void> {
    if (!environment.production) return; // local dev (Docker) never sleeps

    SERVICE_URLS.forEach(u => fetch(u, { mode: 'no-cors', cache: 'no-store' }).catch(() => {}));

    // Only show the overlay if the backend doesn't answer quickly (i.e. it was asleep).
    const showTimer = setTimeout(() => (this.waking = true), 2000);
    const tick = setInterval(() => this.seconds++, 1000);
    const start = Date.now();

    while (Date.now() - start < 180000) {
      try {
        const r = await fetch(environment.apiUrl + '/parkinglots', { cache: 'no-store' });
        if (r.ok) break;
      } catch { /* still waking */ }
      await new Promise(res => setTimeout(res, 3000));
    }

    clearTimeout(showTimer);
    clearInterval(tick);
    this.waking = false;
  }
}
