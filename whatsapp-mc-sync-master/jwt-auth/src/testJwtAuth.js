const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const { getSalesforceAccessToken, testSalesforceApi } = require('./salesforceAuth');

async function main() {
  console.log('1) Reading private.key and signing JWT (RS256)...');
  console.log('2) Requesting Salesforce OAuth token...');

  const auth = await getSalesforceAccessToken({
    privateKeyPath: process.env.SF_PRIVATE_KEY_PATH
      ? path.resolve(__dirname, '..', '..', process.env.SF_PRIVATE_KEY_PATH)
      : path.join(__dirname, '..', 'keys', 'private.key'),
  });
  console.log('3) Access token received.');
  console.log(`   instance_url: ${auth.instanceUrl}`);
  console.log(`   token_type:   ${auth.tokenType}`);
  console.log(`   access_token: ${auth.accessToken.slice(0, 12)}...`);

  console.log('4) Testing Salesforce REST API (Chats__c describe)...');
  const apiResult = await testSalesforceApi(auth);
  console.log('5) REST API success:');
  console.log(`   object: ${apiResult.objectName} (${apiResult.label})`);
  console.log(`   fields: ${apiResult.fieldCount}`);
  console.log(`   MC_Integration_Key__c present: ${apiResult.hasMcIntegrationKey}`);
}

main().catch((err) => {
  console.error('JWT auth test failed:');
  console.error(err.message || err);
  process.exit(1);
});
