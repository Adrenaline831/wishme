// Telegram notes, scheduled by Cloudflare Workers.
const NOTES = ["Коты выбирают ее сами","Тяжёлый люкс","Ахн волосы","Не злится","Красный диплом","Разрешила кусаться","Красивый почерк","Мечта свекрови","Умная","Носит шапку","Old money style 🔥🔥🔥","Обещала угостить шоколадкой Казахстан","Загадочная","Идеальные портреты","Фарфоровая кожа","Будущий блогер","Лучшая в рисовании","Дорого пахнет","Утро в 5:00","VIP-казашка","Есть увлечения","Потешная","101 грамота","Невероятная улыбка","Дисциплинированная","Квин невер край","Эстетик фото","Красивые глаза","Фанбаза ✓","Умеет слушать","Амбициозная","✂.","Живёт во дворце","Любит математику","Муза","Милая","С дипломом 20 в 1","Ахн голос","Шарит за нишевые мемы","Гордость нации","Модельная внешность","Талантливая","Сдаст сессию укладкой","Не носит дурацкие дизайны маникюра","Женственная","Greenflag","Умеет спикать инглиш","Хот","102 грамота уже в печати","Продуктивная","Лучший рост","Недосягаемая","Творческая","В сферах, которыми интересуется, ей нет равных","София ш"];
const SLOT = 300;
const nowSeconds = () => Math.floor(Date.now() / 1000);

export function inWindow(seconds) {
  // Kazakhstan uses UTC+5. The window ends at local midnight.
  const localMinutes = ((Math.floor(seconds / 60) + 300) % 1440 + 1440) % 1440;
  return localMinutes >= 450;
}

export function shuffledOrder() {
  const order = NOTES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

async function telegram(env, method, body) {
  try {
    const res = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(12000)
    });
    const data = await res.json();
    return { ok: res.ok && data.ok, result: data.result, code: data.error_code || res.status };
  } catch {
    return { ok: false, code: 0 };
  }
}

async function initialize(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS leases (name TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS subscribers (chat_id TEXT PRIMARY KEY, order_json TEXT NOT NULL, position INTEGER NOT NULL, due INTEGER NOT NULL, active INTEGER NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS subscribers_due ON subscribers(active, due)")
  ]);
}

async function poll(env) {
  const db = env.DB;
  const saved = await db.prepare("SELECT value FROM state WHERE key='offset'").first();
  const response = await telegram(env, "getUpdates", {
    offset: saved ? Number(saved.value) : 0, limit: 20, timeout: 0, allowed_updates: ["message"]
  });
  await db.prepare("INSERT OR REPLACE INTO state (key,value) VALUES (?,?)").bind("telegram_status", response.ok ? "ok" : "error " + response.code).run();
  if (!response.ok) return;
  const statements = [];
  for (const update of response.result) {
    const msg = update.message;
    if (!msg || msg.chat.type !== "private" || typeof msg.text !== "string") continue;
    const command = msg.text.trim().split(/\s+/)[0].split("@")[0];
    const chat = String(msg.chat.id);
    if (command === "/start") {
      statements.push(db.prepare(
        "INSERT INTO subscribers (chat_id,order_json,position,due,active) VALUES (?,?,0,?,1) " +
        "ON CONFLICT(chat_id) DO UPDATE SET active=1"
      ).bind(chat, JSON.stringify(shuffledOrder()), nowSeconds()));
    } else if (command === "/stop") {
      statements.push(db.prepare("UPDATE subscribers SET active=0 WHERE chat_id=?").bind(chat));
    }
  }
  if (response.result.length) {
    const offset = response.result[response.result.length - 1].update_id + 1;
    statements.push(db.prepare("INSERT OR REPLACE INTO state (key,value) VALUES ('offset',?)").bind(String(offset)));
  }
  if (statements.length) await db.batch(statements);
}

async function deliver(env) {
  if (!inWindow(nowSeconds())) return;
  const db = env.DB;
  const rows = await db.prepare(
    "SELECT chat_id,order_json,position FROM subscribers WHERE active=1 AND due<=? AND position<? ORDER BY due ASC LIMIT 30"
  ).bind(nowSeconds(), NOTES.length).all();
  for (let i = 0; i < rows.results.length; i += 5) {
    const now = nowSeconds();
    if (!inWindow(now)) break;
    const group = rows.results.slice(i, i + 5);
    const responses = await Promise.all(group.map(row => {
      const order = JSON.parse(row.order_json);
      return telegram(env, "sendMessage", {
        chat_id: row.chat_id,
        text: "✉️ Записка " + (row.position + 1) + "/55\n" + NOTES[order[row.position]]
      });
    }));
    const writes = group.map((row, j) => {
      const response = responses[j];
      if (response.ok) {
        const next = (Math.floor(now / SLOT) + 1) * SLOT;
        return db.prepare("UPDATE subscribers SET position=position+1,due=? WHERE chat_id=? AND position=?")
          .bind(next, row.chat_id, row.position);
      }
      if (response.code === 403)
        return db.prepare("UPDATE subscribers SET active=0 WHERE chat_id=?").bind(row.chat_id);
      return db.prepare("UPDATE subscribers SET due=? WHERE chat_id=?").bind(now + SLOT, row.chat_id);
    });
    await db.batch(writes);
  }
}

async function tick(env) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("Bot token is not configured");
  const db = env.DB;
  await initialize(db);
  const owner = crypto.randomUUID();
  const now = nowSeconds();
  const lock = await db.prepare(
    "INSERT INTO leases (name,owner,expires) VALUES ('tick',?,?) " +
    "ON CONFLICT(name) DO UPDATE SET owner=excluded.owner,expires=excluded.expires WHERE leases.expires<=? RETURNING owner"
  ).bind(owner, now + 240, now).first();
  if (!lock) return;
  try {
    await poll(env);
    await deliver(env);
  } finally {
    await db.prepare("DELETE FROM leases WHERE name='tick' AND owner=?").bind(owner).run();
  }
}

export default {
  async scheduled(controller, env) {
    await tick(env);
  },
  async fetch() {
    return new Response("Why55 bot is scheduled via Cloudflare Cron.", {
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
};


