import { Injectable } from '@nestjs/common';
import { createDecipheriv, createHash, createHmac } from 'node:crypto';
import { decompressFromEncodedURIComponent } from 'lz-string';
import { BpjsProduct, IntegrationSettings } from './integration-settings';
import { asObject, ProviderError, providerEndpoint, providerJson } from './provider-http';

@Injectable()
export class BpjsClient {
  constructor(private readonly settings: IntegrationSettings) {}

  async request(product: BpjsProduct, path: string, method: 'GET' | 'POST' = 'GET', payload?: object, write = false) {
    const config = this.settings.bpjs(product);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', config.secret).update(`${config.consId}&${timestamp}`).digest('base64');
    const raw = await providerJson(providerEndpoint(config.base, path), {
      method,
      headers: {
        'X-cons-id': config.consId,
        'X-timestamp': timestamp,
        'X-signature': signature,
        user_key: config.userKey,
        Accept: 'application/json',
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    }, write);
    const envelope = asObject(raw);
    const metadata = asObject(envelope?.metaData ?? envelope?.metadata);
    if (!metadata) throw new ProviderError('BPJS_ENVELOPE_INVALID', !write, write);
    const code = String(metadata.code ?? '');
    if (code !== '200') {
      throw new ProviderError(/^\d{3}$/.test(code) ? `BPJS_CODE_${code}` : 'BPJS_REJECTED',
        ['429', '500', '502', '503', '504'].includes(code) && !write,
        write && ['500', '502', '503', '504'].includes(code));
    }
    if (typeof envelope?.response !== 'string') {
      return { metaData: { code: '200' }, response: envelope?.response ?? null };
    }
    try {
      const key = createHash('sha256').update(`${config.consId}${config.secret}${timestamp}`).digest();
      const decipher = createDecipheriv('aes-256-cbc', key, key.subarray(0, 16));
      const compressed = decipher.update(envelope.response, 'base64', 'utf8') + decipher.final('utf8');
      if (compressed.length > 1_000_000) throw new Error();
      const result = decompressFromEncodedURIComponent(compressed);
      if (!result) throw new Error();
      return { metaData: { code: '200' }, response: JSON.parse(result) as unknown };
    } catch {
      throw new ProviderError('BPJS_RESPONSE_DECODE_FAILED', false, write);
    }
  }
}
