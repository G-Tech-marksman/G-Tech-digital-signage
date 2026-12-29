# Android release signing

CI builds **signed release** APKs with a stable keystore so each update can install over the previous one.

## GitHub Actions secrets

| Secret | Purpose |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of `altera-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias (`altera`) |
| `ANDROID_KEY_PASSWORD` | Key password |

Do **not** commit `.jks` or password files.

## First install after switching keys

Apps already installed from older **debug** CI builds use a different certificate. Uninstall the old player/manager once, then install the new signed release. Later updates will overwrite cleanly.
