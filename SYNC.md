# Pair two Rebound clients

Rebound works offline by default. An optional Node relay stores one encrypted plan. Use a separate relay and pairing code per student. There is no public Rebound server. The relay serves data only and does not host a website.

## Local test

1. From the project directory run `npm run relay` with Node 22.21 or later. By default it listens on `127.0.0.1:8787`. It creates a random code in the **pairing** file in the private directory printed in the terminal. Keep that file out of screenshots, source control and chat.
2. Start your own plan in the first client. Go to **Settings → Device sync**. Enter `http://127.0.0.1:8787` and paste the code. Select **Connect devices**.
3. Repeat with another local client, for example a second Chromium profile. A sample plan yields to the remote copy. When both clients already have real work, choose which copy to keep. Export first if you want to retain both.
4. Mark an assignment done. Return to the other client and allow up to 12 seconds for it to refresh. Use **Sync now** in Settings for an immediate check. Automatic checks pause while the page is hidden, editing or focusing. A disconnected client keeps a local copy.

For a connected Android development device, the Android SDK tool `adb reverse tcp:8787 tcp:8787` forwards device loopback to this computer. WebView policies vary. If loopback HTTP is disallowed, use a trusted HTTPS address. Do not put a computer's loopback address into an unconnected phone.

## Private hosted relay

To reach devices on different networks run `node scripts/sync-server.mjs` on a host you control with persistent disk. Keep the default loopback binding behind a TLS reverse proxy and forward only `/v1/plan`. The client accepts HTTPS origins and loopback test URLs. Use a certificate your phone trusts. Configure rate limits at the proxy and avoid logging requests or authorization headers. Test with sample data first.

| Variable | Purpose |
| --- | --- |
| PORT | Port for the relay process. Defaults to 8787. |
| REBOUND_BIND | Listen address. Defaults to 127.0.0.1. |
| REBOUND_DATA | Persistent directory, defaulting to .rebound-private under the account’s home directory. |
| REBOUND_KEY | Optional high-entropy pairing code. Supply a random 32-byte value as 64 lowercase hex characters via private environment configuration. When omitted the relay generates and saves a private key file on first launch. |

## Data and limits

- Client-side Web Crypto encrypts each snapshot with AES-GCM, a fresh 12-byte nonce and the revision as additional authenticated data. Authentication and encryption use separate SHA-256 derivations from the random code. The relay operator has access to that code, so use a trusted host. The relay keeps a revision and ciphertext on disk. It can observe network metadata and payload sizes.
- Pairing credentials are kept in local app storage. Anyone with the pairing code or access to that storage can read and modify the plan. This prototype does not provide a hardware key vault or multiple accounts.
- The server compares revisions before writing. When both copies have changed, automatic replacement stops. Pick a copy in Settings. Simultaneous edits are not merged. Transfers include assignments, the daily budget, energy and absence dates. The running timer stays on its original device.
- Use **Disconnect** before clearing a device if you want to keep the remote plan. Disconnecting does not erase server storage. For a clean reset stop the relay, back up any wanted data, and start a separate private directory with a new key.
- No telemetry or shared database is required. The relay is a single-user prototype. Do not store real student records on infrastructure you have not assessed.
