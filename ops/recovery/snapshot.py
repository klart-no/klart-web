"""Cold backup and offline verification. No command writes to the source."""
import configparser
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import uuid

ROOT = Path(__file__).resolve().parents[2]
BUCKETS = {"no-wedding-photos", "no-supplier-media"}
REMOTE = "vault:"
OBJECTS = """
select json_build_object(
 'buckets', (select coalesce(json_agg(id order by id),'[]') from storage.buckets),
 'files', (select coalesce(json_agg(json_build_array(bucket_id,name,metadata->>'size',updated_at)
 order by bucket_id,name),'[]') from storage.objects));
"""


def require(condition, message):
    if not condition:
        raise ValueError(message)


def run(*args):
    # Subprocess errors may contain private filenames or connection strings.
    return subprocess.run(args, check=True, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL).stdout


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def profiles():
    config = configparser.ConfigParser(interpolation=None)
    config.read(os.environ["RCLONE_CONFIG"])
    for remote in ("source", "vault"):
        profile = config[remote]
        require(profile["type"] == "s3" and profile["endpoint"].startswith("https://"),
                "Only S3 over TLS is supported")
        require(profile["secret_access_key"] not in ("", "REPLACE"), "Missing key")
    require(config["source"]["endpoint"] != config["vault"]["endpoint"] and
            config["source"]["access_key_id"] != config["vault"]["access_key_id"],
            "Use an independent destination")
    require(not any(key.startswith("RCLONE_") and key != "RCLONE_CONFIG"
                    for key in os.environ), "Unexpected rclone override")


def inventory():
    raw = run("psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", OBJECTS)
    result = json.loads(raw)
    require(set(result["buckets"]) <= BUCKETS, "Unreviewed storage bucket")
    return result


def capture(folder):
    before = inventory()
    dump = folder / "records.dump"
    run("pg_dump", "--format=custom", "--data-only", "--no-owner", "--no-privileges",
        "--table=public.*", "--table=auth.users", "--table=auth.identities",
        "--table=auth.mfa_factors", "--strict-names", "--file", dump)
    run("pg_restore", "--file", os.devnull, dump)
    shutil.copytree(ROOT / "supabase" / "migrations", folder / "migrations")
    (folder / "storage.json").write_text(json.dumps(before))
    for bucket in before["buckets"]:
        target = folder / "media" / bucket
        run("rclone", "copy", "source:" + bucket, target)
        run("rclone", "check", "--download", "source:" + bucket, target)
    expected = {bucket + "/" + name: int(size) for bucket, name, size, _ in before["files"]}
    media = folder / "media"
    actual = {p.relative_to(media).as_posix(): p.stat().st_size
              for p in media.rglob("*") if p.is_file()}
    require(expected == actual and inventory() == before, "Storage changed or incomplete")


def checksums(folder):
    return {p.relative_to(folder).as_posix(): digest(p)
            for p in folder.rglob("*") if p.is_file() and p != folder / "manifest.json"}


def seal(folder, work, certificate):
    run("openssl", "x509", "-checkend", "86400", "-noout", "-in", certificate)
    (folder / "manifest.json").write_text(json.dumps(checksums(folder), sort_keys=True))
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    archive = work / (stamp + "-" + uuid.uuid4().hex + ".tar.cms")
    plain = work / "bundle.tar"
    with tarfile.open(plain, "w") as tar:
        tar.add(folder, arcname="snapshot")
    run("openssl", "cms", "-encrypt", "-binary", "-aes-256-gcm", "-in", plain,
        "-outform", "DER", "-out", archive, "-recip", certificate,
        "-keyopt", "rsa_padding_mode:oaep", "-keyopt", "rsa_oaep_md:sha256")
    return archive


def publish(archive, remote):
    # Never sync or prune. Read back the encrypted object before reporting success.
    key = remote.rstrip("/") + "/" + archive.name
    run("rclone", "copyto", "--immutable", archive, key)
    check = archive.parent / "returned.cms"
    run("rclone", "copyto", key, check)
    require(digest(archive) == digest(check), "Remote verification failed")
    print("Verified encrypted object", archive.name, digest(archive))


def unpack(archive, work, private_key):
    plain = work / "restored.tar"
    # OpenSSL must authenticate the entire object before the tar reader runs.
    run("openssl", "cms", "-decrypt", "-binary", "-inform", "DER",
        "-in", archive, "-out", plain, "-inkey", private_key)
    with tarfile.open(plain) as tar:
        seen = set()
        for entry in tar:
            require(entry.isfile() or entry.isdir(), "Unexpected archive member")
            parts = Path(entry.name).parts
            require(parts and parts[0] == "snapshot" and ".." not in parts
                    and parts not in seen, "Unsafe path")
            seen.add(parts)
        tar.extractall(work, filter="data")
    folder = work / "snapshot"
    require(checksums(folder) == json.loads((folder / "manifest.json").read_text()),
            "Archive contents changed")
    return folder


def main():
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        if sys.argv[1:] == ["backup"]:
            require(os.environ.get("PGSERVICE") and os.environ.get("RCLONE_CONFIG"),
                    "Missing profiles")
            profiles()
            bucket = os.environ["VAULT_BUCKET"]
            require(re.fullmatch("[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", bucket)
                    and bucket not in BUCKETS, "Invalid destination")
            folder = work / "input"
            folder.mkdir()
            capture(folder)
            archive = seal(folder, work, os.environ["RECOVERY_CERT"])
            publish(archive, REMOTE + bucket + "/nordicoccasions")
        elif len(sys.argv) == 4 and sys.argv[1] == "recover":
            destination = Path(sys.argv[3]).resolve()
            require(not destination.exists() and not destination.is_relative_to(ROOT),
                    "Use a new folder outside the repository")
            folder = unpack(Path(sys.argv[2]), work, os.environ["RECOVERY_KEY"])
            run("pg_restore", "--file", os.devnull, folder / "records.dump")
            destination.mkdir(mode=0o700)
            shutil.copytree(folder, destination, dirs_exist_ok=True)
        else:
            raise ValueError("Use backup or recover <archive> <new-folder>")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        sys.exit(f"Backup operation failed in {exc.cmd[0]} (exit {exc.returncode})")
    except Exception as exc:
        sys.exit(f"Backup operation stopped ({type(exc).__name__})")
