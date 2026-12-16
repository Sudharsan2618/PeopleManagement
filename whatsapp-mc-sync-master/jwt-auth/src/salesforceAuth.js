const fs = require('fs');
const path = require('path');
const https = require('https');
const jwt = require('jsonwebtoken');

function createHttpsAgent() {
  // Corporate proxies often break Node's default CA chain.
  // Set SF_TLS_INSECURE=true in .env for local/dev machines.
  const insecure =
    process.env.SF_TLS_INSECURE === 'true' ||
    process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0';
  return new https.Agent({ rejectUnauthorized: !insecure });
}

/**
 * Read private.key and exchange a signed JWT for a Salesforce access token.
 */
async function getSalesforceAccessToken(config = {}) {
  const {
    clientId = process.env.SF_CLIENT_ID,
    username = process.env.SF_USERNAME,
    loginUrl = process.env.SF_LOGIN_URL || 'https://login.salesforce.com',
    privateKeyPath = process.env.SF_PRIVATE_KEY_PATH || path.join(__dirname, '..', 'keys', 'private.key'),
    audience = process.env.SF_AUDIENCE || loginUrl,
  } = config;

  if (!clientId) {
    throw new Error('Missing SF_CLIENT_ID (Connected App Consumer Key)');
  }
  if (!username) {
    throw new Error('Missing SF_USERNAME (integration user username)');
  }

  // Prefer SF_PRIVATE_KEY (Render / hosted secrets). Fall back to key file for local runs.
  let privateKey = process.env.SF_PRIVATE_KEY || config.privateKey;
  if (privateKey) {
    privateKey = privateKey.replace(/\\n/g, '\n').trim();
  } else {
    privateKey = fs.readFileSync(privateKeyPath, 'utf8');
  }

  // 1–2. Build and sign RSA-SHA256 JWT
  const assertion = jwt.sign(
    {
      iss: clientId,
      sub: username,
      aud: audience,
      exp: Math.floor(Date.now() / 1000) + 3 * 60,
    },
    privateKey,
    { algorithm: 'RS256' }
  );

  // 3–4. Exchange JWT for access token
  const tokenUrl = new URL('/services/oauth2/token', loginUrl);
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  }).toString();

  const tokenResponse = await postForm(tokenUrl, body);
  if (!tokenResponse.access_token) {
    throw new Error(`Token response missing access_token: ${JSON.stringify(tokenResponse)}`);
  }

  return {
    accessToken: tokenResponse.access_token,
    instanceUrl: tokenResponse.instance_url,
    tokenType: tokenResponse.token_type,
    issuedAt: tokenResponse.issued_at,
    raw: tokenResponse,
  };
}

/**
 * 5. Test Salesforce REST API with the access token.
 */
async function testSalesforceApi({ accessToken, instanceUrl }) {
  const apiUrl = new URL('/services/data/v59.0/sobjects/Chats__c/describe', instanceUrl);
  const result = await getJson(apiUrl, accessToken);
  return {
    objectName: result.name,
    label: result.label,
    fieldCount: Array.isArray(result.fields) ? result.fields.length : 0,
    hasMcIntegrationKey: Array.isArray(result.fields)
      ? result.fields.some((f) => f.name === 'MC_Integration_Key__c')
      : false,
  };
}

function postForm(url, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        agent: createHttpsAgent(),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch (err) {
            return reject(new Error(`Non-JSON token response (${res.statusCode}): ${data}`));
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(
              new Error(
                `Token request failed (${res.statusCode}): ${JSON.stringify(parsed)}`
              )
            );
          }
          resolve(parsed);
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function getJson(url, accessToken) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'GET',
        agent: createHttpsAgent(),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch (err) {
            return reject(new Error(`Non-JSON API response (${res.statusCode}): ${data}`));
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(
              new Error(`API request failed (${res.statusCode}): ${JSON.stringify(parsed)}`)
            );
          }
          resolve(parsed);
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

module.exports = {
  getSalesforceAccessToken,
  testSalesforceApi,
};
