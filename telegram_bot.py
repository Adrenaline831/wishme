import json
import os
import random
import sqlite3
import time
import urllib.error
import urllib.request
from datetime import datetime, time as daytime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
ZONE = ZoneInfo("Asia/Almaty")
INTERVAL = 300


def load_notes():
    html = (ROOT / "main.html").read_text(encoding="utf-8")
    line = next(line for line in html.splitlines() if line.startswith("const R="))
    notes = json.loads(line[len("const R="):].split(".split(", 1)[0]).split("|")
    if len(notes) != 55:
        raise ValueError("Expected 55 notes")
    return notes


def in_window(timestamp):
    return datetime.fromtimestamp(timestamp, ZONE).time() >= daytime(7, 30)


def api(token, method, payload):
    request = urllib.request.Request(
        "https://api.telegram.org/bot" + token + "/" + method,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            result = json.load(response)
        if not result.get("ok"):
            raise RuntimeError("Telegram request failed")
        return result["result"]
    except (urllib.error.URLError, TimeoutError, ValueError):
        raise RuntimeError("Telegram request failed") from None


def open_db(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS subscribers (
            chat_id INTEGER PRIMARY KEY, order_json TEXT NOT NULL,
            position INTEGER NOT NULL, due REAL NOT NULL, active INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    """)
    return db


def handle_message(db, token, message, notes):
    if message.get("chat", {}).get("type") != "private":
        return
    chat_id = message["chat"]["id"]
    allowed = os.environ.get("TELEGRAM_CHAT_ID")
    if allowed and str(chat_id) != allowed:
        return
    command = message.get("text", "").split(maxsplit=1)[0:1]
    command = command[0].split("@")[0] if command else ""
    if command == "/start":
        row = db.execute("SELECT position FROM subscribers WHERE chat_id=?", (chat_id,)).fetchone()
        if row is None:
            order = list(range(len(notes)))
            random.shuffle(order)
            db.execute("INSERT INTO subscribers VALUES (?,?,?,?,1)",
                       (chat_id, json.dumps(order), 0, time.time()))
        else:
            db.execute("UPDATE subscribers SET active=1 WHERE chat_id=?", (chat_id,))
        db.commit()
        api(token, "sendMessage", {"chat_id": chat_id, "text":
            "Ты подписан на записки. Они приходят каждые 5 минут с 07:30 до 00:00 по времени Казахстана. Остановить можно командой /stop."})
    elif command == "/stop":
        db.execute("UPDATE subscribers SET active=0 WHERE chat_id=?", (chat_id,))
        db.commit()
        api(token, "sendMessage", {"chat_id": chat_id, "text": "Рассылка остановлена. Для продолжения отправь /start."})


def deliver(db, token, notes, now):
    if not in_window(now):
        return
    rows = db.execute(
        "SELECT chat_id,order_json,position FROM subscribers WHERE active=1 AND due<=? AND position<?",
        (now, len(notes)),
    ).fetchall()
    for chat_id, order_json, position in rows:
        if not in_window(time.time()):
            break
        order = json.loads(order_json)
        try:
            api(token, "sendMessage", {"chat_id": chat_id,
                "text": f"✉️ Записка {position + 1}/55\n{notes[order[position]]}"})
        except RuntimeError:
            continue
        db.execute("UPDATE subscribers SET position=?, due=? WHERE chat_id=?",
                   (position + 1, time.time() + INTERVAL, chat_id))
        db.commit()


def main():
    token = os.environ["TELEGRAM_BOT_TOKEN"]
    notes = load_notes()
    db = open_db(os.environ.get("BOT_DB", str(ROOT / "data" / "bot.sqlite3")))
    while True:
        try:
            row = db.execute("SELECT value FROM settings WHERE key='offset'").fetchone()
            offset = int(row[0]) if row else 0
            updates = api(token, "getUpdates", {"offset": offset, "timeout": 2,
                "allowed_updates": ["message"]})
            for update in updates:
                handle_message(db, token, update.get("message", {}), notes)
                db.execute("INSERT OR REPLACE INTO settings VALUES ('offset',?)",
                           (str(update["update_id"] + 1),))
                db.commit()
        except RuntimeError:
            time.sleep(5)
        deliver(db, token, notes, time.time())


if __name__ == "__main__":
    main()

