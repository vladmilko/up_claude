#!/usr/bin/env python3
"""Хук SessionEnd на /clear: отправляет выжимку сессий в облачную routine.

Берутся все ещё не разобранные сессии проекта, не только очищенная.

Модель локально не вызывается. Ретроспективу и issues делает routine,
её адрес и токен лежат в ~/.claude/retros/routine.json:
{"url": "https://api.anthropic.com/v1/claude_code/routines/trig_.../fire",
 "token": "sk-ant-oat01-..."}

Секреты ищет gitleaks по необрезанному тексту и затем регулярки SECRETS.
Если gitleaks не отработал, ничего не отправляется.

--dry-run печатает то, что ушло бы в облако, и ничего не отправляет.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path

OUT = Path.home() / ".claude" / "retros"
LOG = OUT / "auto-retro.log"
CONFIG = OUT / "routine.json"
STATE = OUT / "state"
MIN_TOOL_CALLS = 30  # меньше — разбирать нечего
MAX_AGE_DAYS = 7
MAX_TEXT = 60_000  # у /fire предел 65 536 символов

SECRETS = [
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----",
    r"eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}",
    r"\b(?:sk-|ghp_|gho_|ghs_|github_pat_|xox[abp]-|AKIA)[\w-]{10,}",
    r"(?<=://)[^/\s:@]+:[^/\s@]+(?=@)",
    r"(?i)(?<=X-Amz-Signature=)[0-9a-f]+",
    r"(?i)(?<=Bearer )[\w.~+/=-]{8,}",
    r"(?i)(?:password|passwd|secret|token|api[_-]?key|access[_-]?key)\w*[\"']?\s*[:=]\s*[\"']?[^\s\"',}]{4,}",
    r"[\w.+-]+@[\w-]+\.[\w.-]+",
]


def redact(text):
    for pattern in SECRETS:
        text = re.sub(pattern, "[скрыто]", text)
    return text.replace(str(Path.home()), "~")


def log(message):
    OUT.mkdir(parents=True, exist_ok=True)
    with LOG.open("a") as file:
        file.write(f"{datetime.now():%F %T} cloud: {message}\n")


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def clean(value, found):
    """Вырезает найденное из всех строк значения, пока оно не обрезано."""
    if isinstance(value, str):
        for secret in found:
            value = value.replace(secret, "[скрыто]")
        return redact(value)
    if isinstance(value, dict):
        return {key: clean(item, found) for key, item in value.items()}
    if isinstance(value, list):
        return [clean(item, found) for item in value]
    return value


def scan(text):
    """Секреты, найденные gitleaks. Любой его сбой отменяет отправку."""
    result = subprocess.run(
        [shutil.which("gitleaks") or "/opt/homebrew/bin/gitleaks", "stdin",
         "--no-banner", "--log-level", "error", "--exit-code", "2",
         # Комментарий gitleaks:allow в тексте сессии не отключает проверку.
         "--ignore-gitleaks-allow",
         "--report-format", "json", "--report-path", "-"],
        input=text, capture_output=True, text=True, timeout=120,
        cwd=OUT,  # чтобы не подхватить .gitleaks.toml проекта
    )
    if result.returncode not in (0, 2):
        raise RuntimeError(f"gitleaks: код {result.returncode}: {result.stderr[:300]}")
    found = {item["Secret"] for item in json.loads(result.stdout or "[]")}
    # Длинные первыми, иначе от вложенного останется хвост.
    return sorted(filter(None, found), key=len, reverse=True)


def parse(transcript, done):
    """Реплики и вызовы без вывода инструментов, начиная после done вызовов."""
    entries, calls, used = [], 0, Counter()
    for raw in transcript.read_text().splitlines():
        try:
            record = json.loads(raw)
        except json.JSONDecodeError:  # идущая сессия: строка недописана
            continue
        kind = record.get("type")
        if kind not in ("user", "assistant") or record.get("isSidechain"):
            continue
        if record.get("isMeta"):
            continue
        content = (record.get("message") or {}).get("content")
        if isinstance(content, str):
            if calls >= done and (record.get("origin") or {}).get("kind") == "human":
                entries.append(("USER: ", content))
            continue
        for block in content or []:
            if block["type"] == "tool_use":
                calls += 1
            if calls <= done and done:
                continue
            if block["type"] == "text":
                entries.append((f"{kind.upper()}: ", block["text"]))
            elif block["type"] == "tool_use":
                used[block["name"]] += 1
                args = block.get("input")
                if block["name"] == "Skill":
                    args = args.get("skill", "")
                entries.append((f"CALL {block['name']}: ", args))
            elif block["type"] == "tool_result":
                result = block.get("content")
                text = result if isinstance(result, str) else json.dumps(result, ensure_ascii=False)
                # Сам вывод не передаётся: в нём и секреты, и чужой текст.
                note = f"  -> {len(text)} символов"
                if block.get("is_error"):
                    entries.append((f"{note}, ошибка: ", text))
                else:
                    entries.append((note, ""))
    return entries, calls, dict(used)


def render(entries, limit):
    lines = []
    for prefix, value in entries:
        if not isinstance(value, str):
            value = json.dumps(value, ensure_ascii=False)
        lines.append(prefix + value[:limit])
    return "\n".join(lines)


def transcripts(root):
    """Свежие транскрипты проекта и его worktree, новые первыми."""
    slug = re.sub(r"[^A-Za-z0-9]", "-", str(root))
    projects = Path.home() / ".claude" / "projects"
    since = time.time() - MAX_AGE_DAYS * 86400
    files = [
        *projects.glob(f"{slug}/*.jsonl"),
        *projects.glob(f"{slug}--claude-worktrees-*/*.jsonl"),
    ]
    fresh = [f for f in files if f.stat().st_mtime >= since]
    return sorted(fresh, key=lambda f: f.stat().st_mtime, reverse=True)


def collect(root):
    """Текст для routine и отметки о разобранном. Не влезшее ждёт следующего /clear."""
    parts, marks, left = [], {}, MAX_TEXT
    for transcript in transcripts(root):
        state = STATE / transcript.stem
        done = int(state.read_text()) if state.exists() else 0
        entries, calls, used = parse(transcript, done)
        if calls - done < MIN_TOOL_CALLS:
            continue
        found = scan("\n".join(t for _, value in entries for t in strings(value)))
        entries = [(prefix, clean(value, found)) for prefix, value in entries]
        for limit in (2000, 800, 300, 120, 60):
            body = render(entries, limit)
            part = (
                f'<session id="{transcript.stem[:8]}">\n'
                f"Все вызовы: {used}\nСтроки обрезаны до {limit} символов.\n"
                f"{body}\n</session>"
            )
            if len(part) <= left:
                break
        else:
            if parts:
                continue
            # Одна огромная сессия: оставляем её конец.
            part = part[-left:]
        parts.append(part)
        marks[transcript.stem] = calls
        left -= len(part) + 1
    return "\n".join(parts), marks


def send(root):
    text, marks = collect(root)
    if not marks:
        log("отправлять нечего")
        return
    config = json.loads(CONFIG.read_text())
    request = urllib.request.Request(
        config["url"],
        data=json.dumps({"text": text}).encode(),
        headers={
            "Authorization": f"Bearer {config['token']}",
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        url = json.load(response)["claude_code_session_url"]
    STATE.mkdir(parents=True, exist_ok=True)
    for session_id, calls in marks.items():
        (STATE / session_id).write_text(str(calls))
    log(f"сессий отправлено {len(marks)}: {url}")


def project_root(cwd):
    common = subprocess.run(
        ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
        cwd=cwd, capture_output=True, text=True, check=True,
    ).stdout.strip()
    return Path(common).parent


def main():
    args = sys.argv[1:]
    if args[:1] == ["--worker"]:
        try:
            send(Path(args[1]))
        except urllib.error.HTTPError as error:
            log(f"HTTP {error.code}: {redact(error.read().decode())[:500]}")
        except Exception as error:  # фоновому процессу больше некому сообщить
            log(repr(error))
        return

    if "--dry-run" in args:
        root = project_root(os.getcwd())
        text, marks = collect(root)
        print(text)
        print(f"--- сессий {len(marks)}, символов {len(text)}", file=sys.stderr)
        return
    event = json.load(sys.stdin)
    if not CONFIG.exists():
        log("нет routine.json, ретро отложено")
        return
    root = project_root(event["cwd"])
    # /clear не ждёт отправки.
    subprocess.Popen(
        [sys.executable, __file__, "--worker", str(root)],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )


if __name__ == "__main__":
    main()
