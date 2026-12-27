import crypto from 'node:crypto';
import { SignedXml } from 'xml-crypto';

// A stand-in for a SAML identity provider such as Keycloak, Okta or Entra ID.
// It holds its own key and certificate and signs messages the way they do.

const SHA256_WITH_RSA = Buffer.from('300d06092a864886f70d01010b0500', 'hex');
const COMMON_NAME = Buffer.from('0603550403', 'hex');

const der = (tag, ...parts) => {
  const content = Buffer.concat(parts.map((part) => Buffer.from(part)));
  const length = content.length;
  const header =
    length < 128
      ? [tag, length]
      : length < 256
      ? [tag, 0x81, length]
      : [tag, 0x82, length >> 8, length & 0xff];

  return Buffer.concat([Buffer.from(header), content]);
};

const sequence = (...parts) => der(0x30, ...parts);

// Node.js can read X.509 certificates but can't create them, and keeping a
// private key in the repository would set off secret scanners.
const createCertificate = ({ privateKey, publicKey }) => {
  const name = sequence(
    der(0x31, sequence(COMMON_NAME, der(0x0c, 'identity provider')))
  );

  const toBeSigned = sequence(
    der(0x02, [1]),
    SHA256_WITH_RSA,
    name,
    sequence(der(0x17, '200101000000Z'), der(0x17, '491231235959Z')),
    name,
    publicKey.export({ type: 'spki', format: 'der' })
  );

  const signature = crypto.sign('sha256', toBeSigned, privateKey);

  return sequence(
    toBeSigned,
    SHA256_WITH_RSA,
    der(0x03, [0], signature)
  ).toString('base64');
};

const minutesFromNow = (minutes) =>
  new Date(Date.now() + minutes * 60 * 1000).toISOString();

const createId = () => `_${crypto.randomUUID()}`;

export const createSamlIdentityProvider = () => {
  const keyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const entityId = 'https://idp.example.com';

  const sign = (xml, elementName) => {
    const element = `//*[local-name(.)='${elementName}']`;

    const signedXml = new SignedXml({
      privateKey: keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
      canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
      signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
    });

    signedXml.addReference({
      xpath: element,
      digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
      transforms: [
        'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
        'http://www.w3.org/2001/10/xml-exc-c14n#',
      ],
    });

    signedXml.computeSignature(xml, {
      location: {
        reference: `${element}/*[local-name(.)='Issuer']`,
        action: 'after',
      },
    });

    return signedXml.getSignedXml();
  };

  const encode = (xml) => Buffer.from(xml).toString('base64');

  return {
    certificate: createCertificate(keyPair),

    createResponse({
      samlAuthProvider,
      nameId,
      sessionIndex,
      attributes = {},
      audience = samlAuthProvider.issuer,
      expiresInMinutes = 5,
      signed = true,
      tamper = (xml) => xml,
    }) {
      const destination = samlAuthProvider.loginCallBackUrl;
      const issuedAt = minutesFromNow(-10);
      const expiresAt = minutesFromNow(expiresInMinutes);

      const attributeStatement = Object.entries(attributes)
        .map(([name, values]) => {
          const attributeValues = [values]
            .flat()
            .map(
              (value) => `<saml:AttributeValue>${value}</saml:AttributeValue>`
            )
            .join('');

          return `<saml:Attribute Name="${name}">${attributeValues}</saml:Attribute>`;
        })
        .join('');

      const xml =
        `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${createId()}" Version="2.0" IssueInstant="${issuedAt}" Destination="${destination}">` +
        `<saml:Issuer>${entityId}</saml:Issuer>` +
        `<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>` +
        `<saml:Assertion ID="${createId()}" Version="2.0" IssueInstant="${issuedAt}">` +
        `<saml:Issuer>${entityId}</saml:Issuer>` +
        `<saml:Subject>` +
        `<saml:NameID Format="urn:oasis:names:tc:SAML:2.0:nameid-format:persistent">${nameId}</saml:NameID>` +
        `<saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData Recipient="${destination}" NotOnOrAfter="${expiresAt}"/></saml:SubjectConfirmation>` +
        `</saml:Subject>` +
        `<saml:Conditions NotBefore="${issuedAt}" NotOnOrAfter="${expiresAt}"><saml:AudienceRestriction><saml:Audience>${audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions>` +
        `<saml:AuthnStatement AuthnInstant="${issuedAt}" SessionIndex="${sessionIndex}"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement>` +
        `<saml:AttributeStatement>${attributeStatement}</saml:AttributeStatement>` +
        `</saml:Assertion>` +
        `</samlp:Response>`;

      const response = signed ? sign(sign(xml, 'Assertion'), 'Response') : xml;

      return encode(tamper(response));
    },

    createLogoutRequest({ samlAuthProvider, nameId, sessionIndex }) {
      const xml =
        `<samlp:LogoutRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${createId()}" Version="2.0" IssueInstant="${minutesFromNow(
          0
        )}" Destination="${samlAuthProvider.loginUrl.replace(
          '/login/',
          '/logout/'
        )}">` +
        `<saml:Issuer>${entityId}</saml:Issuer>` +
        `<saml:NameID>${nameId}</saml:NameID>` +
        `<samlp:SessionIndex>${sessionIndex}</samlp:SessionIndex>` +
        `</samlp:LogoutRequest>`;

      return encode(sign(xml, 'LogoutRequest'));
    },
  };
};
