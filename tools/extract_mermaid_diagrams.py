from __future__ import annotations

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "VISUAL_DOCUMENTATION.md"
OUT_DIR = ROOT / "docs" / "diagrams"


def slugify(value: str) -> str:
    value = value.lower()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")[:70] or "diagram"


def nearest_heading(lines: list[str], line_index: int) -> str:
    for index in range(line_index, -1, -1):
        line = lines[index].strip()
        if line.startswith("### "):
            return line[4:].strip()
        if line.startswith("## "):
            return line[3:].strip()
    return "Diagram"


def main() -> None:
    markdown = SOURCE.read_text(encoding="utf-8")
    lines = markdown.splitlines()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for old in OUT_DIR.glob("*.mmd"):
        old.unlink()

    pattern = re.compile(r"```mermaid\n(.*?)\n```", re.DOTALL)
    manifest_lines = ["# Rendered Mermaid Diagram Manifest", ""]

    for number, match in enumerate(pattern.finditer(markdown), start=1):
        line_index = markdown[: match.start()].count("\n")
        title = nearest_heading(lines, line_index)
        filename = f"{number:02d}-{slugify(title)}.mmd"
        path = OUT_DIR / filename
        content = f"%% {title}\n{match.group(1).strip()}\n"
        path.write_text(content, encoding="utf-8")
        manifest_lines.append(f"- {number:02d}. {title}: `{filename}`")

    (OUT_DIR / "MANIFEST.md").write_text("\n".join(manifest_lines) + "\n", encoding="utf-8")
    print(f"Extracted {number if 'number' in locals() else 0} Mermaid diagrams to {OUT_DIR}")


if __name__ == "__main__":
    main()
