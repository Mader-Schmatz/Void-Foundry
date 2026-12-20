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

/// Folder of the settings, apart from every slot.
pub fn settings_dir(root: &Path) -> PathBuf {
    root.join("settings")
}

/// Folder of one save slot (1..=SLOT_COUNT).
pub fn slot_dir(root: &Path, slot: u8) -> PathBuf {
    root.join(format!("slot-{slot}"))
}

pub const SLOT_COUNT: u8 = 3;

/// Saves from before the slot screen live directly in the root folder: they become slot 1.
pub fn migrate_legacy(root: &Path) -> std::io::Result<()> {
    let slot1 = slot_dir(root, 1);
    if !main_path(root).exists() || main_path(&slot1).exists() {
        return Ok(());
    }
    fs::create_dir_all(&slot1)?;
    fs::rename(main_path(root), main_path(&slot1))?;
    for n in 1..=BACKUP_COUNT {
        let from = backup_path(root, n);
        if from.exists() {
            fs::rename(&from, backup_path(&slot1, n))?;
        }
    }
    Ok(())
}

/// Moves a slot into a dated trash folder instead of deleting it, so nothing is lost by a misclick.
pub fn discard_slot(root: &Path, slot: u8, stamp: u128) -> std::io::Result<()> {
    let dir = slot_dir(root, slot);
    if !dir.exists() {
        return Ok(());
    }
    let trash = root.join("deleted");
    fs::create_dir_all(&trash)?;
    fs::rename(&dir, trash.join(format!("slot-{slot}-{stamp}")))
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
    fn legacy_save_becomes_slot_one() {
        let root = tempfile::tempdir().unwrap();
        write_save(root.path(), "{\"n\":1}").unwrap();
        write_save(root.path(), "{\"n\":2}").unwrap();
        migrate_legacy(root.path()).unwrap();
        assert!(read_candidates(root.path()).is_empty());
        assert_eq!(read_candidates(&slot_dir(root.path(), 1)), vec!["{\"n\":2}", "{\"n\":1}"]);
        // Idempotent.
        migrate_legacy(root.path()).unwrap();
        assert_eq!(read_candidates(&slot_dir(root.path(), 1)).len(), 2);
    }

    #[test]
    fn discarded_slot_is_kept_in_trash() {
        let root = tempfile::tempdir().unwrap();
        write_save(&slot_dir(root.path(), 2), "{}").unwrap();
        discard_slot(root.path(), 2, 42).unwrap();
        assert!(read_candidates(&slot_dir(root.path(), 2)).is_empty());
        assert!(root.path().join("deleted").join("slot-2-42").join("save.json").exists());
    }

    #[test]
    fn settings_survive_deleting_a_slot() {
        let root = tempfile::tempdir().unwrap();
        write_save(&settings_dir(root.path()), "{\"maxFps\":144}").unwrap();
        write_save(&slot_dir(root.path(), 1), "{}").unwrap();
        discard_slot(root.path(), 1, 7).unwrap();
        assert_eq!(read_candidates(&settings_dir(root.path())), vec!["{\"maxFps\":144}"]);
    }

    #[test]
    fn empty_dir_has_no_candidates() {
        let dir = tempfile::tempdir().unwrap();
        assert!(read_candidates(dir.path()).is_empty());
    }
}
