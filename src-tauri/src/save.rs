//! Savegame IO: atomic writes (temp file + rename) and 3 rotating backups.
//! Validation and migration happen in the TypeScript core; this side only stores bytes.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

pub const BACKUP_COUNT: usize = 3;
const FILE_NAME: &str = "save.json";

fn main_path(dir: &Path) -> PathBuf {
    dir.join(FILE_NAME)
}

fn backup_path(dir: &Path, n: usize) -> PathBuf {
    dir.join(format!("{FILE_NAME}.bak{n}"))
}

/// Writes `json` as the new main save. The previous main save becomes bak1, bak1 becomes bak2, and so on.
pub fn write_save(dir: &Path, json: &str) -> std::io::Result<()> {
    fs::create_dir_all(dir)?;
    let tmp = dir.join(format!("{FILE_NAME}.tmp"));
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(json.as_bytes())?;
        f.sync_all()?;
    }
    for n in (1..BACKUP_COUNT).rev() {
        let from = backup_path(dir, n);
        if from.exists() {
            fs::rename(&from, backup_path(dir, n + 1))?;
        }
    }
    let main = main_path(dir);
    if main.exists() {
        fs::rename(&main, backup_path(dir, 1))?;
    }
    fs::rename(&tmp, &main)
}

/// All stored saves that can be read as text, newest first.
pub fn read_candidates(dir: &Path) -> Vec<String> {
    std::iter::once(main_path(dir))
        .chain((1..=BACKUP_COUNT).map(|n| backup_path(dir, n)))
        .filter_map(|p| fs::read_to_string(p).ok())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rotates_backups_and_keeps_three() {
        let dir = tempfile::tempdir().unwrap();
        for i in 1..=5 {
            write_save(dir.path(), &format!("{{\"n\":{i}}}")).unwrap();
        }
        let c = read_candidates(dir.path());
        assert_eq!(c, vec!["{\"n\":5}", "{\"n\":4}", "{\"n\":3}", "{\"n\":2}"]);
        assert!(!dir.path().join("save.json.tmp").exists());
    }

    #[test]
    fn empty_dir_has_no_candidates() {
        let dir = tempfile::tempdir().unwrap();
        assert!(read_candidates(dir.path()).is_empty());
    }
}
