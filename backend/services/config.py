from pathlib import Path
import os


def load_env_file():
    project_root = Path(__file__).resolve().parents[2]

    for env_path in [project_root / ".env", project_root / "backend" / ".env"]:
        if not env_path.exists():
            continue

        for line in env_path.read_text().splitlines():
            clean_line = line.strip()

            if not clean_line or clean_line.startswith("#") or "=" not in clean_line:
                continue

            key, value = clean_line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env_file()


def get_seoul_api_key():
    return os.getenv("SEOUL_API_KEY")
