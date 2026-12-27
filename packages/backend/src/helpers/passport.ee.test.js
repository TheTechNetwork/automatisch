import { inflateRawSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import nock from 'nock';
import request from 'supertest';
import app from '../app.js';
import appConfig from '@/config/app.js';
import AccessToken from '@/models/access-token.js';
import Identity from '@/models/identity.ee.js';
import User from '@/models/user.js';
import { createUser } from '@/factories/user.js';
import { createRoleMapping } from '@/factories/role-mapping.js';
import { createSamlAuthProvider } from '@/factories/saml-auth-provider.ee.js';
import { createSamlIdentityProvider } from '@/factories/saml-identity-provider.ee.js';

describe('SAML authentication', () => {
  let identityProvider, samlAuthProvider, login;

  const signIn = (SAMLResponse, issuer = samlAuthProvider.issuer) =>
    request(app)
      .post(`/login/saml/${issuer}/callback`)
      .type('form')
      .send({ SAMLResponse });

  const expectNobodySignedIn = async () => {
    expect(await User.query().resultSize()).toBe(0);
    expect(await AccessToken.query().resultSize()).toBe(0);
  };

  beforeEach(async () => {
    identityProvider = createSamlIdentityProvider();

    samlAuthProvider = await createSamlAuthProvider({
      certificate: identityProvider.certificate,
      signatureAlgorithm: 'sha256',
    });

    login = {
      samlAuthProvider,
      nameId: 'jane-at-the-identity-provider',
      sessionIndex: 'session-1',
      attributes: {
        [samlAuthProvider.firstnameAttributeName]: 'Jane',
        [samlAuthProvider.surnameAttributeName]: 'Doe',
        [samlAuthProvider.emailAttributeName]: 'jane.doe@example.com',
        [samlAuthProvider.roleAttributeName]: 'staff',
      },
    };
  });

  describe('GET /login/saml/:issuer', () => {
    it('should send the user to the identity provider', async () => {
      const response = await request(app)
        .get(`/login/saml/${samlAuthProvider.issuer}`)
        .expect(302);

      const location = new URL(response.headers.location);
      const authnRequest = inflateRawSync(
        Buffer.from(location.searchParams.get('SAMLRequest'), 'base64')
      ).toString();

      expect(location.origin + location.pathname).toBe(
        samlAuthProvider.entryPoint
      );
      expect(authnRequest).toContain(
        `AssertionConsumerServiceURL="${samlAuthProvider.loginCallBackUrl}"`
      );
      expect(authnRequest).toContain(
        `>${samlAuthProvider.issuer}</saml:Issuer>`
      );
    });

    it('should respond with an error for an unknown issuer', async () => {
      await request(app).get('/login/saml/unknown').expect(500);
    });
  });

  describe('POST /login/saml/:issuer/callback', () => {
    it('should create the user and sign them in', async () => {
      const response = await signIn(
        identityProvider.createResponse(login)
      ).expect(302);

      const user = await User.query()
        .findOne({ email: 'jane.doe@example.com' })
        .throwIfNotFound();

      expect(user.fullName).toBe('Jane Doe');
      expect(user.roleId).toBe(samlAuthProvider.defaultRoleId);

      const identity = await Identity.query().findOne({ user_id: user.id });

      expect(identity.remoteId).toBe(login.nameId);
      expect(identity.providerId).toBe(samlAuthProvider.id);

      const location = new URL(response.headers.location);

      expect(location.origin).toBe(new URL(appConfig.webAppUrl).origin);
      expect(location.pathname).toBe('/login/callback');

      const token = location.searchParams.get('token');
      const accessToken = await AccessToken.query().findOne({ token });

      expect(accessToken.userId).toBe(user.id);
      expect(accessToken.samlSessionId).toBe(login.sessionIndex);

      const currentUser = await request(app)
        .get('/internal/api/v1/users/me')
        .set('Authorization', token)
        .expect(200);

      expect(currentUser.body.data.id).toBe(user.id);
    });

    it('should give a new user the role mapped to their remote role', async () => {
      const roleMapping = await createRoleMapping({
        samlAuthProviderId: samlAuthProvider.id,
        remoteRoleName: 'editors',
      });

      login.attributes[samlAuthProvider.roleAttributeName] = [
        'staff',
        'editors',
      ];

      await signIn(identityProvider.createResponse(login)).expect(302);

      const user = await User.query().findOne({
        email: 'jane.doe@example.com',
      });

      expect(user.roleId).toBe(roleMapping.roleId);
    });

    it('should sign in the same user the next time', async () => {
      await signIn(identityProvider.createResponse(login)).expect(302);

      await signIn(
        identityProvider.createResponse({ ...login, sessionIndex: 'session-2' })
      ).expect(302);

      const accessTokens = await AccessToken.query();

      expect(await User.query().resultSize()).toBe(1);
      expect(accessTokens.length).toBe(2);
      expect(accessTokens[0].userId).toBe(accessTokens[1].userId);
    });

    it('should respond with an error when the email belongs to another user', async () => {
      await createUser({ email: 'jane.doe@example.com' });

      await signIn(identityProvider.createResponse(login)).expect(422);
    });

    it('should reject a response that is not signed', async () => {
      await signIn(
        identityProvider.createResponse({ ...login, signed: false })
      ).expect(500);

      await expectNobodySignedIn();
    });

    it('should reject a response that was changed after signing', async () => {
      const tamper = (xml) => {
        const changed = xml.replace(
          'jane.doe@example.com',
          'admin@example.com'
        );

        expect(changed).not.toBe(xml);

        return changed;
      };

      await signIn(
        identityProvider.createResponse({ ...login, tamper })
      ).expect(500);

      await expectNobodySignedIn();
    });

    it('should reject a response signed by another identity provider', async () => {
      const otherIdentityProvider = createSamlIdentityProvider();

      await signIn(otherIdentityProvider.createResponse(login)).expect(500);

      await expectNobodySignedIn();
    });

    it('should reject a response meant for another application', async () => {
      await signIn(
        identityProvider.createResponse({ ...login, audience: 'another-app' })
      ).expect(500);

      await expectNobodySignedIn();
    });

    it('should reject an expired response', async () => {
      await signIn(
        identityProvider.createResponse({ ...login, expiresInMinutes: -5 })
      ).expect(500);

      await expectNobodySignedIn();
    });

    it('should respond with an error for an unknown issuer', async () => {
      await signIn(identityProvider.createResponse(login), 'unknown').expect(
        500
      );

      await expectNobodySignedIn();
    });
  });

  describe('POST /logout/saml/:issuer', () => {
    it('should revoke the access token of the session', async () => {
      await signIn(identityProvider.createResponse(login)).expect(302);

      await signIn(
        identityProvider.createResponse({ ...login, sessionIndex: 'session-2' })
      ).expect(302);

      const entryPoint = new URL(samlAuthProvider.entryPoint);

      const remoteLogout = nock(entryPoint.origin)
        .post(entryPoint.pathname)
        .reply(200);

      const SAMLRequest = identityProvider.createLogoutRequest(login);

      const response = await request(app)
        .post(`/logout/saml/${samlAuthProvider.issuer}`)
        .type('form')
        .send({ SAMLRequest })
        .expect(302);

      expect(response.headers.location).toContain(
        samlAuthProvider.remoteLogoutUrl
      );
      expect(remoteLogout.isDone()).toBe(true);

      const revoked = await AccessToken.query().findOne({
        saml_session_id: 'session-1',
      });
      const untouched = await AccessToken.query().findOne({
        saml_session_id: 'session-2',
      });

      expect(revoked.revokedAt).not.toBeNull();
      expect(untouched.revokedAt).toBeNull();
    });

    it('should respond with not found for an unknown session', async () => {
      await signIn(identityProvider.createResponse(login)).expect(302);

      const SAMLRequest = identityProvider.createLogoutRequest({
        ...login,
        sessionIndex: 'unknown',
      });

      await request(app)
        .post(`/logout/saml/${samlAuthProvider.issuer}`)
        .type('form')
        .send({ SAMLRequest })
        .expect(404);
    });
  });
});
