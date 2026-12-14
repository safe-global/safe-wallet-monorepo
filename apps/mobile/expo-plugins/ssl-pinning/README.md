# SSL Pinning Expo Config Plugin

`withSSLPinning.js` pins certificate public keys for the configured domains: with TrustKit on iOS and with the OkHttp certificate pinner on Android.

## Changing the pins

The pinned domains and hashes are `sslPinningDomains` in `apps/mobile/app.config.ts`. The same pins apply to every build variant, so the list holds the production and the staging domains. The app pins the root CAs, not the leaf certificate, because the leaf and intermediate certificates rotate (see the comment there).

Get the public key hashes of a domain with the script:

```bash
cd apps/mobile
node scripts/getCertificates.js safe-client.safe.global safe-client.staging.5afe.dev
```

After a change of the pins, rebuild the app completely.

## Testing

1. With the correct hashes, requests to the pinned domains work.
2. Change one hash to an invalid value (for example all `A`s), rebuild the app, and reinstall it or clear its data. Requests to the pinned domains must fail.
3. Requests through a proxy such as [Proxyman](https://proxyman.io/) or [Charles Proxy](https://www.charlesproxy.com/) must fail.

**iOS keeps a TLS session cache**, so a request can still pass after you change a hash. Delete and reinstall the app, or reset the simulator.
