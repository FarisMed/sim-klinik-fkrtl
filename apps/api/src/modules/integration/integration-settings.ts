import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';

export const bpjsProducts = ['VCLAIM', 'ANTREAN', 'APLICARES'] as const;
export type BpjsProduct = (typeof bpjsProducts)[number];

function scope(...parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

@Injectable()
export class IntegrationSettings {
  constructor(private readonly env: ConfigService) {}

  private read(name: string): string {
    return this.env.get<string>(name)?.trim() ?? '';
  }

  private https(name: string): URL {
    try {
      const url = new URL(this.read(name));
      if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) throw new Error();
      url.pathname = url.pathname.replace(/\/+$/, '') + '/';
      return url;
    } catch {
      throw new ServiceUnavailableException(`URL HTTPS belum valid: ${name}`);
    }
  }

  private require(names: string[]) {
    const missing = names.filter((name) => !this.read(name));
    if (missing.length) throw new ServiceUnavailableException(`Isi parameter server: ${missing.join(', ')}`);
  }

  bpjsMode() {
    return this.read('BPJS_BRIDGE_MODE').toUpperCase() || 'SANDBOX_MOCK';
  }

  bpjs(product: BpjsProduct) {
    if (this.bpjsMode() !== 'LIVE_BPJS') throw new ServiceUnavailableException('Koneksi BPJS eksternal belum aktif.');
    const environment = this.read('BPJS_ENVIRONMENT').toUpperCase();
    if (environment !== 'DEV' && environment !== 'PROD') {
      throw new ServiceUnavailableException('BPJS_ENVIRONMENT harus DEV atau PROD.');
    }
    const prefix = `BPJS_${environment}_`;
    const key = `${prefix}${product}_USER_KEY`;
    this.require([`${prefix}PPK_CODE`, `${prefix}CONS_ID`, `${prefix}SECRET_KEY`, key]);
    const base = this.https(`${prefix}${product}_BASE_URL`);
    const other = `BPJS_${environment === 'DEV' ? 'PROD' : 'DEV'}_${product}_BASE_URL`;
    if (this.read(other) && this.https(other).href === base.href) {
      throw new ServiceUnavailableException('Base URL BPJS DEV dan PROD harus berbeda.');
    }
    const ppkCode = this.read(`${prefix}PPK_CODE`);
    const consId = this.read(`${prefix}CONS_ID`);
    return {
      environment, base, ppkCode, consId, secret: this.read(`${prefix}SECRET_KEY`), userKey: this.read(key),
      dispatchScope: scope('BPJS', environment, product, base.href, ppkCode, consId),
    };
  }

  satusehatEnvironment() {
    return this.read('SATUSEHAT_ENVIRONMENT').toUpperCase() || 'OFF';
  }

  satusehat() {
    const environment = this.satusehatEnvironment();
    if (environment !== 'STAGING' && environment !== 'PROD') {
      throw new ServiceUnavailableException('SATUSEHAT_ENVIRONMENT belum diaktifkan (STAGING atau PROD).');
    }
    const prefix = `SATUSEHAT_${environment}_`;
    this.require([`${prefix}ORGANIZATION_ID`, `${prefix}CLIENT_ID`, `${prefix}CLIENT_SECRET`]);
    const auth = this.https(`${prefix}AUTH_BASE_URL`);
    const fhir = this.https(`${prefix}FHIR_BASE_URL`);
    const host = environment === 'STAGING' ? 'api-satusehat-stg.dto.kemkes.go.id' : 'api-satusehat.kemkes.go.id';
    if (auth.host !== host || fhir.host !== host || auth.pathname !== '/oauth2/v1/' || fhir.pathname !== '/fhir-r4/v1/') {
      throw new ServiceUnavailableException('Gunakan endpoint SATUSEHAT resmi yang sesuai dengan profil aktif.');
    }
    const organizationId = this.read(`${prefix}ORGANIZATION_ID`);
    const clientId = this.read(`${prefix}CLIENT_ID`);
    return {
      environment, auth, fhir, organizationId, clientId, clientSecret: this.read(`${prefix}CLIENT_SECRET`),
      dispatchScope: scope('SATUSEHAT', environment, auth.href, fhir.href, organizationId, clientId),
    };
  }

  workerEnabled() {
    return this.read('INTEGRATION_WORKER_ENABLED') === 'true';
  }

  status() {
    const check = (load: () => unknown) => {
      try {
        load();
        return { configured: true };
      } catch (error) {
        return { configured: false, reason: error instanceof ServiceUnavailableException ? error.message : 'Konfigurasi tidak valid.' };
      }
    };
    return {
      verification: 'CONFIGURATION_ONLY',
      workerEnabled: this.workerEnabled(),
      bpjs: {
        mode: this.bpjsMode(),
        environment: this.read('BPJS_ENVIRONMENT') || null,
        products: Object.fromEntries(bpjsProducts.map((product) => [product, check(() => this.bpjs(product))])),
      },
      satusehat: {
        environment: this.satusehatEnvironment(),
        ...check(() => this.satusehat()),
      },
    };
  }
}
