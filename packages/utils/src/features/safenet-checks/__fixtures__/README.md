# Live-captured fixtures

Only captured data is checked in. Build synthetic sequences in the test with the `builders/rawLogs` factories.

`safenet-gnosis-chain.captured.json` holds one approved check and one split dispute from the 2026-10-05 capture of the previous Gnosis Chain deployment (Consensus `0x98810887…b390`, Oracle `0x544F12bA…DDD0`, replaced on 2026-10-06). The addresses to scan for a new capture are in its provenance.

- When you capture again, keep the correlated proposal, the oracle lifecycle, the attestation and the epoch group key.
- That deployment emitted a seven-field `NewRequest`. Remove those logs from a capture: the decoder reads only the eight-field form (with `daoFeeShare`).
- The reader tests send the raw logs through JSON-RPC and verify the real signature.
