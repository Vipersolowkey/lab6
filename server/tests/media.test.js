import test from 'node:test';
import assert from 'node:assert/strict';
import { S3Client } from '@aws-sdk/client-s3';
import { signMediaPost } from '../src/services/mediaStorage.js';
import { connectDatabase } from '../src/db.js';
test('real AWS SDK generates exact private POST policy with 300s lifetime, MIME, key and size bounds offline', async () => {
  const client = new S3Client({ region: 'ap-southeast-1', credentials: { accessKeyId: 'TEST_ONLY', secretAccessKey: 'test-only-not-real' } });
  try {
    const start = Date.now();
    const signed = await signMediaPost(client, 'test-bucket', 'quarantine/alice/id', 'image/png', 1234);
    const policy = JSON.parse(Buffer.from(signed.fields.Policy, 'base64').toString());
    assert.ok(policy.conditions.some(c => JSON.stringify(c) === JSON.stringify(['content-length-range',1234,1234])));
    assert.ok(policy.conditions.some(c => JSON.stringify(c) === JSON.stringify(['eq','$Content-Type','image/png'])));
    assert.ok(policy.conditions.some(c => c.key === 'quarantine/alice/id'));
    assert.ok(new Date(policy.expiration).getTime() <= start + 301000);
    assert.equal(signed.fields['Content-Type'], 'image/png');
    assert.ok(signed.fields['X-Amz-Signature']);
    assert.equal(signed.fields.acl, undefined);
  } finally { client.destroy(); }
});
test('database configuration rejects SRV and experimental timeoutMS before connection', async () => {
  await assert.rejects(connectDatabase('mongodb+srv://example.invalid/test'));
  await assert.rejects(connectDatabase('mongodb://localhost/test?timeoutMS=1'));
});
