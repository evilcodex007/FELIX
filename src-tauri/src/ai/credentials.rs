//! Secure storage for AI provider API keys.
//!
//! Primary path: the OS credential store via the `keyring` crate — Windows
//! Credential Manager, macOS Keychain, or the Linux Secret Service (over
//! D-Bus). This is what runs on the target Windows laptop.
//!
//! Fallback path: when the OS store is unavailable (as it reliably is in
//! this project's headless Linux cloud container — there is no D-Bus
//! session bus there at all, the same reason the system tray logs
//! "Unable to get the session bus" warnings), keys are instead encrypted
//! with AES-256-GCM under a key derived from a random secret generated
//! once and stored in a file under the app-data directory with
//! restrictive permissions, and the ciphertext is kept in its own file —
//! never in the SQLite database, which is more likely to be backed up,
//! synced, or inspected casually. This fallback exists so the app still
//! functions in environments without a usable OS keyring; on Windows the
//! primary path is expected to work and this fallback should not trigger.
//!
//! Neither path ever logs a key's value. `has_credential` (a boolean) is
//! the only thing that reaches SQLite or the frontend.

use aes_gcm::aead::{Aead, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use rand::RngCore;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

const SERVICE_NAME: &str = "com.felix.desktop";

#[derive(Debug, thiserror::Error)]
pub enum CredentialError {
    #[error("keyring error: {0}")]
    Keyring(String),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("encryption error: {0}")]
    Crypto(String),
}

pub struct CredentialStore {
    fallback_dir: PathBuf,
}

impl CredentialStore {
    pub fn new(app_data_dir: &Path) -> Self {
        let fallback_dir = app_data_dir.join("secure");
        Self { fallback_dir }
    }

    /// Stores a provider's API key. Tries the OS keyring first; falls
    /// back to the encrypted file store only if the keyring is
    /// unavailable (e.g. no D-Bus Secret Service running).
    pub fn set_key(&self, provider_id: &str, key: &str) -> Result<(), CredentialError> {
        match keyring::Entry::new(SERVICE_NAME, provider_id) {
            Ok(entry) => match entry.set_password(key) {
                Ok(()) => return Ok(()),
                Err(e) => {
                    eprintln!(
                        "[felix-ai] OS keyring unavailable ({e}), using encrypted file fallback \
                         for provider '{provider_id}' — expected on this Linux container, should \
                         not happen on Windows"
                    );
                }
            },
            Err(e) => {
                eprintln!("[felix-ai] could not open OS keyring ({e}), using encrypted fallback");
            }
        }
        self.set_key_fallback(provider_id, key)
    }

    pub fn get_key(&self, provider_id: &str) -> Result<Option<String>, CredentialError> {
        if let Ok(entry) = keyring::Entry::new(SERVICE_NAME, provider_id) {
            match entry.get_password() {
                Ok(pw) => return Ok(Some(pw)),
                Err(keyring::Error::NoEntry) => {}
                Err(_) => { /* fall through to the file fallback below */ }
            }
        }
        self.get_key_fallback(provider_id)
    }

    pub fn delete_key(&self, provider_id: &str) -> Result<(), CredentialError> {
        if let Ok(entry) = keyring::Entry::new(SERVICE_NAME, provider_id) {
            let _ = entry.delete_credential();
        }
        let path = self.fallback_path(provider_id);
        if path.exists() {
            fs::remove_file(path)?;
        }
        Ok(())
    }

    // ---- encrypted file fallback ----

    fn fallback_path(&self, provider_id: &str) -> PathBuf {
        let safe_id: String = provider_id
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
            .collect();
        self.fallback_dir.join(format!("{safe_id}.cred"))
    }

    fn machine_key_path(&self) -> PathBuf {
        self.fallback_dir.join(".machine_key")
    }

    /// A random 256-bit key generated once per install and kept next to
    /// (not inside) the SQLite database, with owner-only permissions on
    /// Unix. This is a pragmatic fallback, not a substitute for a real OS
    /// keyring — documented as such in docs/PRIVACY_AND_SECURITY.md.
    fn machine_key(&self) -> Result<[u8; 32], CredentialError> {
        fs::create_dir_all(&self.fallback_dir)?;
        let path = self.machine_key_path();
        if let Ok(bytes) = fs::read(&path) {
            if bytes.len() == 32 {
                let mut key = [0u8; 32];
                key.copy_from_slice(&bytes);
                return Ok(key);
            }
        }
        let mut key = [0u8; 32];
        OsRng.fill_bytes(&mut key);
        let mut file = fs::File::create(&path)?;
        file.write_all(&key)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            file.set_permissions(fs::Permissions::from_mode(0o600))?;
        }
        Ok(key)
    }

    fn set_key_fallback(&self, provider_id: &str, key: &str) -> Result<(), CredentialError> {
        let machine_key = self.machine_key()?;
        let cipher = Aes256Gcm::new_from_slice(&machine_key)
            .map_err(|e| CredentialError::Crypto(e.to_string()))?;
        let mut nonce_bytes = [0u8; 12];
        OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from_slice(&nonce_bytes);
        let ciphertext = cipher
            .encrypt(nonce, key.as_bytes())
            .map_err(|e| CredentialError::Crypto(e.to_string()))?;

        let mut out = Vec::with_capacity(12 + ciphertext.len());
        out.extend_from_slice(&nonce_bytes);
        out.extend_from_slice(&ciphertext);

        fs::create_dir_all(&self.fallback_dir)?;
        fs::write(self.fallback_path(provider_id), out)?;
        Ok(())
    }

    fn get_key_fallback(&self, provider_id: &str) -> Result<Option<String>, CredentialError> {
        let path = self.fallback_path(provider_id);
        if !path.exists() {
            return Ok(None);
        }
        let data = fs::read(&path)?;
        if data.len() < 12 {
            return Ok(None);
        }
        let (nonce_bytes, ciphertext) = data.split_at(12);
        let machine_key = self.machine_key()?;
        let cipher = Aes256Gcm::new_from_slice(&machine_key)
            .map_err(|e| CredentialError::Crypto(e.to_string()))?;
        let plaintext = cipher
            .decrypt(Nonce::from_slice(nonce_bytes), ciphertext)
            .map_err(|e| CredentialError::Crypto(e.to_string()))?;
        Ok(Some(String::from_utf8_lossy(&plaintext).to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fallback_round_trips_a_key() {
        let dir = std::env::temp_dir().join(format!("felix-cred-test-{}", uuid::Uuid::new_v4()));
        let store = CredentialStore::new(&dir);
        // Force the fallback path directly (CI/sandbox has no OS keyring).
        store.set_key_fallback("test-provider", "sk-super-secret").unwrap();
        let got = store.get_key_fallback("test-provider").unwrap();
        assert_eq!(got.as_deref(), Some("sk-super-secret"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn fallback_returns_none_for_unknown_provider() {
        let dir = std::env::temp_dir().join(format!("felix-cred-test-{}", uuid::Uuid::new_v4()));
        let store = CredentialStore::new(&dir);
        assert!(store.get_key_fallback("nope").unwrap().is_none());
        let _ = fs::remove_dir_all(&dir);
    }
}
