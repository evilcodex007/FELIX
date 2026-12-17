//! Minimal Server-Sent-Events line buffering shared by both provider
//! implementations. Network reads don't arrive pre-split on line
//! boundaries, so incomplete lines at the end of a chunk are held over
//! and prepended to the next one.

pub struct SseLineBuffer {
    pending: String,
}

impl SseLineBuffer {
    pub fn new() -> Self {
        Self { pending: String::new() }
    }

    /// Feeds raw bytes in; returns any complete lines now available
    /// (without their trailing newline).
    pub fn push(&mut self, bytes: &[u8]) -> Vec<String> {
        self.pending.push_str(&String::from_utf8_lossy(bytes));
        let mut lines = Vec::new();
        while let Some(idx) = self.pending.find('\n') {
            let line: String = self.pending.drain(..=idx).collect();
            lines.push(line.trim_end_matches(['\r', '\n']).to_string());
        }
        lines
    }
}
