import { Injectable } from '@nestjs/common';
import { IntegrationSettings } from './integration-settings';
import { asObject, ProviderError, providerEndpoint, providerJson } from './provider-http';

@Injectable()
export class SatusehatClient {
  private token?: { scope: string; value: string; validUntil: number };
  private refresh?: { scope: string; promise: Promise<string> };

  constructor(private readonly settings: IntegrationSettings) {}

  private async accessToken(config: ReturnType<IntegrationSettings['satusehat']>): Promise<string> {
    if (this.token?.scope === config.dispatchScope && this.token.validUntil > Date.now()) return this.token.value;
    if (this.refresh?.scope === config.dispatchScope) return this.refresh.promise;
    const promise = this.issueToken(config);
    this.refresh = { scope: config.dispatchScope, promise };
    try {
      return await promise;
    } finally {
      if (this.refresh?.promise === promise) this.refresh = undefined;
    }
  }

  private async issueToken(config: ReturnType<IntegrationSettings['satusehat']>) {
    const endpoint = providerEndpoint(config.auth, 'accesstoken');
    endpoint.searchParams.set('grant_type', 'client_credentials');
    const response = asObject(await providerJson(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret }),
    }));
    if (typeof response?.access_token !== 'string' || !response.access_token) throw new ProviderError('SATUSEHAT_TOKEN_INVALID');
    const lifetime = Number(response.expires_in);
    this.token = {
      scope: config.dispatchScope, value: response.access_token,
      validUntil: Date.now() + (Number.isFinite(lifetime) ? Math.max(0, lifetime - 30) : 0) * 1000,
    };
    return response.access_token;
  }

  async lookupByNik(resource: 'Patient' | 'Practitioner', nik: string): Promise<string> {
    if (!/^\d{16}$/.test(nik)) throw new ProviderError('SATUSEHAT_NIK_INVALID');
    const config = this.settings.satusehat();
    const endpoint = providerEndpoint(config.fhir, resource);
    endpoint.searchParams.set('identifier', `https://fhir.kemkes.go.id/id/nik|${nik}`);
    const get = async (token: string) => providerJson(endpoint, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/fhir+json' },
    });
    const token = await this.accessToken(config);
    let body: unknown;
    try {
      body = await get(token);
    } catch (error) {
      if (!(error instanceof ProviderError) || error.code !== 'PROVIDER_HTTP_401') throw error;
      if (this.token?.value === token) this.token = undefined;
      body = await get(await this.accessToken(config));
    }
    const bundle = asObject(body);
    if (bundle?.resourceType !== 'Bundle' || bundle.type !== 'searchset') throw new ProviderError('SATUSEHAT_SEARCH_INVALID');
    const entries = Array.isArray(bundle.entry) ? bundle.entry : [];
    const total = typeof bundle.total === 'number' ? bundle.total : entries.length;
    if (total === 0) throw new ProviderError('SATUSEHAT_IHS_NOT_FOUND');
    const hasNext = Array.isArray(bundle.link) && bundle.link.some((link) => asObject(link)?.relation === 'next');
    if (total !== 1 || entries.length !== 1 || hasNext) throw new ProviderError('SATUSEHAT_IHS_AMBIGUOUS');
    const result = asObject(asObject(entries[0])?.resource);
    const id = result?.id;
    if (result?.resourceType !== resource || typeof id !== 'string' || !/^[A-Za-z0-9.-]{1,64}$/.test(id)) {
      throw new ProviderError('SATUSEHAT_RESOURCE_ID_INVALID');
    }
    return id;
  }
}
