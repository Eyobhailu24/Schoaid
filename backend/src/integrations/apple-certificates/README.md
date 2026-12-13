# App Store verification roots

Public DER certificates downloaded from Apple's Certificate Authority on 2026-12-12. These are trust anchors, not private keys. The App Store Server Library validates the signing chain, bundle identifier, app identifier, environment, and certificate revocation status.

- [Apple Root CA G3](https://www.apple.com/certificateauthority/AppleRootCA-G3.cer), SHA-256 `63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179`.
- [Apple Root CA G2](https://www.apple.com/certificateauthority/AppleRootCA-G2.cer), SHA-256 `C2B9B042DD57830E7D117DAC55AC8AE19407D38E41D88F3215BC3A8904444A050`.

Review replacements against [Apple PKI](https://www.apple.com/certificateauthority/) when Apple changes the signing chain. Never trust certificates supplied in a purchase request as new roots.
