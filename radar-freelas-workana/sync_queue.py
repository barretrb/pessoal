"""Bridge local entre a fila do Google Apps Script, Telegram e Antigravity."""

import json
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

BID_LIMIT_FILE = Path(__file__).resolve().parent / "bid_limit.local.json"
BRT = timezone(timedelta(hours=-3))


def next_monday_brt(ref: datetime | None = None) -> datetime:
    now_brt = (ref or datetime.now(BRT)).astimezone(BRT)
    days_until_monday = (7 - now_brt.weekday()) % 7
    if days_until_monday == 0:
        days_until_monday = 7
    target_date = (now_brt + timedelta(days=days_until_monday)).date()
    return datetime(target_date.year, target_date.month, target_date.day, 0, 5, 0, tzinfo=BRT)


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


def get_bid_status() -> dict:
    if not BID_LIMIT_FILE.exists():
        return {"jobs_paused": False, "paused_until": None, "reason": None}
    try:
        data = json.loads(BID_LIMIT_FILE.read_text(encoding="utf-8"))
        paused_until_raw = data.get("paused_until")
        if not paused_until_raw:
            return {"jobs_paused": False, "paused_until": None, "reason": None}
        paused_until = datetime.fromisoformat(paused_until_raw)
        if paused_until.tzinfo is None:
            paused_until = paused_until.replace(tzinfo=timezone.utc)
        if paused_until <= datetime.now(timezone.utc):
            return {"jobs_paused": False, "paused_until": None, "reason": None}
        return {
            "jobs_paused": True,
            "paused_until": paused_until.isoformat(),
            "reason": data.get("reason"),
        }
    except Exception:
        return {"jobs_paused": False, "paused_until": None, "reason": None}


def pause_jobs(days_or_date: str | None = None, reason: str | None = None) -> dict:
    now = datetime.now(timezone.utc)
    if not days_or_date or days_or_date.lower() == "next-monday":
        paused_until = next_monday_brt(now)
    else:
        try:
            days = int(days_or_date)
            paused_until = now + timedelta(days=days)
        except ValueError:
            parsed = datetime.fromisoformat(days_or_date)
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            paused_until = parsed
    payload = {
        "jobs_paused": True,
        "paused_until": paused_until.isoformat(),
        "reason": reason or "limite semanal de contatos atingido",
    }
    BID_LIMIT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def resume_jobs() -> dict:
    if BID_LIMIT_FILE.exists():
        BID_LIMIT_FILE.unlink()
    return {"jobs_paused": False, "paused_until": None, "reason": None}


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(
            "Uso: sync_queue.py <ping|pull|ack|enqueue|notify|bid-status|pause-jobs|resume-jobs> [args]"
        )

    cmd = sys.argv[1].lower()

    if cmd == "bid-status":
        print(json.dumps(get_bid_status(), ensure_ascii=False, indent=2))
        return
    if cmd == "pause-jobs":
        arg_until = sys.argv[2] if len(sys.argv) > 2 else None
        arg_reason = sys.argv[3] if len(sys.argv) > 3 else None
        print(json.dumps(pause_jobs(arg_until, arg_reason), ensure_ascii=False, indent=2))
        return
    if cmd == "resume-jobs":
        print(json.dumps(resume_jobs(), ensure_ascii=False, indent=2))
        return

    env = load_env()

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
