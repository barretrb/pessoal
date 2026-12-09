"""Bridge local entre a fila do Google Apps Script, Telegram e Antigravity."""

import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path


def load_env() -> dict:
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.exists():
        raise SystemExit(f"Arquivo .env não encontrado em {env_path}")
    data = {}
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        data[k.strip()] = v.strip()
    return data


def call_webapp(env: dict, params: dict) -> dict:
    base = env.get("WEBAPP_URL", "")
    secret = env.get("QUEUE_SECRET", "")
    if not base or not secret:
        raise SystemExit("WEBAPP_URL e QUEUE_SECRET precisam estar no .env")
    query = urllib.parse.urlencode({"token": secret, **params})
    url = f"{base}?{query}"
    req = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw)


def send_telegram(env: dict, message: str) -> dict:
    token = env.get("TELEGRAM_TOKEN", "")
    chat_id = env.get("CHAT_ID", "")
    if not token or not chat_id:
        raise SystemExit("TELEGRAM_TOKEN e CHAT_ID precisam estar no .env")
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = json.dumps(
        {"chat_id": chat_id, "text": message, "disable_web_page_preview": True}
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Uso: sync_queue.py <ping|pull|ack|enqueue|notify> [args]")

    env = load_env()
    cmd = sys.argv[1].lower()

    if cmd == "ping":
        print(json.dumps(call_webapp(env, {"action": "ping"}), ensure_ascii=False, indent=2))
    elif cmd == "pull":
        print(json.dumps(call_webapp(env, {"action": "pull"}), ensure_ascii=False, indent=2))
    elif cmd == "ack":
        if len(sys.argv) < 3:
            raise SystemExit("Informe o <id> para ack")
        print(json.dumps(call_webapp(env, {"action": "ack", "id": sys.argv[2]}), ensure_ascii=False, indent=2))
    elif cmd == "enqueue":
        if len(sys.argv) < 3:
            raise SystemExit("Informe a <url> para enqueue")
        titulo = sys.argv[3] if len(sys.argv) > 3 else ""
        base = env["WEBAPP_URL"]
        query = urllib.parse.urlencode(
            {"token": env["QUEUE_SECRET"], "action": "enqueue", "url": sys.argv[2], "titulo": titulo}
        )
        with urllib.request.urlopen(f"{base}?{query}", timeout=20) as resp:
            print(json.dumps({"ok": resp.status == 200}, ensure_ascii=False))
    elif cmd == "notify":
        if len(sys.argv) < 3:
            raise SystemExit("Informe a mensagem para notify")
        print(json.dumps(send_telegram(env, sys.argv[2]), ensure_ascii=False, indent=2))
    else:
        raise SystemExit(f"Comando desconhecido: {cmd}")


if __name__ == "__main__":
    main()
