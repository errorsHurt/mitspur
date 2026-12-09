import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

/** Converts Quarkus error payloads into a consistent client-facing Error. */
export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => next(request).pipe(
  catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
    const message = typeof error.error?.error === 'string'
      ? error.error.error
      : error.status === 401
        ? 'Melde dich zuerst an.'
        : error.status === 0
          ? 'Zurzeit ist keine Verbindung zur App verfügbar. Versuche es online erneut.'
          : 'Die Aktion ist fehlgeschlagen.';
    return throwError(() => new Error(message));
  }),
);
