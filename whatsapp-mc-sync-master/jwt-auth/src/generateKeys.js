const fs = require('fs');
const path = require('path');
const selfsigned = require('selfsigned');

async function main() {
  const keysDir = path.join(__dirname, '..', 'keys');
  fs.mkdirSync(keysDir, { recursive: true });

  const notBefore = new Date();
  const notAfter = new Date(notBefore);
  notAfter.setFullYear(notAfter.getFullYear() + 10);

  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: 'WhatsApp MC Sync JWT' }],
    {
      keySize: 2048,
      algorithm: 'sha256',
      notBeforeDate: notBefore,
      notAfterDate: notAfter,
    }
  );

  fs.writeFileSync(path.join(keysDir, 'private.key'), pems.private);
  fs.writeFileSync(path.join(keysDir, 'server.crt'), pems.cert);

  const certBase64 = pems.cert
    .replace('-----BEGIN CERTIFICATE-----', '')
    .replace('-----END CERTIFICATE-----', '')
    .replace(/\r?\n/g, '');

  fs.writeFileSync(path.join(keysDir, 'server.crt.base64'), certBase64);

  console.log('Generated:');
  console.log(' - keys/private.key');
  console.log(' - keys/server.crt');
  console.log(' - keys/server.crt.base64');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
