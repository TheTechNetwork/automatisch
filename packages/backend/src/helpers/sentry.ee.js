import * as Sentry from '@sentry/node';

import appConfig from '@/config/app.js';
import {
  NotFoundError,
  ValidationError,
  UniqueViolationError,
  ForeignKeyViolationError,
  DataError,
} from 'objection';
import QuotaExceededError from '@/errors/quote-exceeded.js';
import HttpError from '@/errors/http.js';
import NotAuthorizedError from '@/errors/not-authorized.js';

const isSentryEnabled = () => {
  if (appConfig.isDev || appConfig.isTest) return false;
  return !!appConfig.sentryDsn;
};

// Trace requests only. The SDK would otherwise also report each time an idle
// worker asks Redis for new jobs.
const tracesSampler = ({ attributes }) =>
  attributes?.['sentry.op'] === 'http.server' ? 1 : 0;

export function init() {
  if (!isSentryEnabled()) return;

  return Sentry.init({
    beforeSend(event, hint) {
      if (
        hint.originalException?.message === 'Not Found' ||
        hint.originalException instanceof NotFoundError
      ) {
        return null;
      }

      if (hint.originalException instanceof QuotaExceededError) {
        return null;
      }

      if (notFoundAppError(hint.originalException)) {
        return null;
      }

      if (hint.originalException instanceof ValidationError) {
        return null;
      }

      if (hint.originalException instanceof UniqueViolationError) {
        return null;
      }

      if (hint.originalException instanceof ForeignKeyViolationError) {
        return null;
      }

      if (hint.originalException instanceof DataError) {
        return null;
      }

      if (hint.originalException instanceof HttpError) {
        return null;
      }

      if (hint.originalException instanceof NotAuthorizedError) {
        return null;
      }

      return event;
    },
    enabled: !!appConfig.sentryDsn,
    dsn: appConfig.sentryDsn,
    // attachErrorHandler reports the errors, so avoid reporting them twice.
    integrations: [Sentry.expressIntegration({ shouldHandleError: false })],
    tracesSampler,
  });
}

const notFoundAppError = (error) => {
  return (
    error?.message?.includes('An application with the') &&
    error.message.includes("key couldn't be found.")
  );
};

// `baseUrl` is reset once a handler fails, so take the prefix, which has no
// parameters in our routers, from the original URL.
const getFullRoute = ({ originalUrl, route }) => {
  if (route.path.includes('*')) return route.path;

  const segments = originalUrl.split('?')[0].replace(/\/$/, '').split('/');
  const routePath = route.path.replace(/\/$/, '');
  const prefixLength = segments.length - routePath.split('/').length + 1;

  return `${segments.slice(0, prefixLength).join('/')}${routePath}` || '/';
};

export function attachRequestNames(app) {
  if (!isSentryEnabled()) return;

  // Name the traces after the route. The SDK can do that itself only when it is
  // loaded before Express, with the `--import` option of Node.js.
  app.use((request, response, next) => {
    const span = Sentry.getActiveSpan();
    const requestSpan = span && Sentry.getRootSpan(span);

    response.once('finish', () => {
      if (!requestSpan || typeof request.route?.path !== 'string') return;

      const route = getFullRoute(request);

      requestSpan.setAttribute('http.route', route);
      Sentry.updateSpanName(requestSpan, `${request.method} ${route}`);
    });

    next();
  });
}

export function attachErrorHandler(app) {
  if (!isSentryEnabled()) return;

  // TODO: narrow down the captured errors in time as we receive samples
  app.use((error, _request, _response, next) => {
    Sentry.captureException(error);
    next(error);
  });
}

export function captureException(exception, captureContext) {
  if (!isSentryEnabled()) return;

  return Sentry.captureException(exception, captureContext);
}
