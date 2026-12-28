import { createHash, timingSafeEqual } from 'node:crypto';

// Hashing first gives both sides the same length, as timingSafeEqual requires.
const hash = (value) => createHash('sha256').update(String(value)).digest();

const isEqual = (actual, expected) =>
  timingSafeEqual(hash(actual), hash(expected));

const getCredentials = (request) => {
  const [scheme, encoded] = (request.headers.authorization || '').split(' ');

  if (scheme.toLowerCase() !== 'basic' || !encoded) return;

  const decoded = Buffer.from(encoded, 'base64').toString();
  const separatorIndex = decoded.indexOf(':');

  if (separatorIndex === -1) return;

  return {
    username: decoded.slice(0, separatorIndex),
    password: decoded.slice(separatorIndex + 1),
  };
};

const basicAuth =
  ({ username, password }) =>
  (request, response, next) => {
    const credentials = getCredentials(request);

    if (credentials) {
      const hasValidUsername = isEqual(credentials.username, username);
      const hasValidPassword = isEqual(credentials.password, password);

      if (hasValidUsername && hasValidPassword) return next();
    }

    response.set('WWW-Authenticate', 'Basic').status(401).end();
  };

export default basicAuth;
