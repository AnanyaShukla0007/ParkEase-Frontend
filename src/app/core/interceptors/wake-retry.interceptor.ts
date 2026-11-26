import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { retry } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

/**
 * Free hosting (Render) puts services to sleep after ~15 min idle. While a service
 * wakes up it answers 429/502/503 (or the browser reports status 0).
 * Instead of failing, retry API calls for up to ~2 minutes.
 */
const RETRY_READ = [0, 429, 502, 503, 504];
const RETRY_WRITE = [429, 503]; // only statuses where the request was surely NOT processed

@Injectable()
export class WakeRetryInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!req.url.startsWith(environment.apiUrl)) {
      return next.handle(req);
    }
    const allowed = req.method === 'GET' ? RETRY_READ : RETRY_WRITE;
    return next.handle(req).pipe(
      retry({
        count: 30,
        delay: (err: unknown, attempt: number) =>
          err instanceof HttpErrorResponse && allowed.includes(err.status)
            ? timer(Math.min(1500 * attempt, 5000))
            : throwError(() => err)
      })
    );
  }
}
