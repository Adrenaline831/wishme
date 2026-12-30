import os
import unittest
from datetime import datetime
from unittest.mock import patch

import telegram_bot as bot


class BotTests(unittest.TestCase):
    def test_window(self):
        for hour, minute, expected in [(0, 0, False), (7, 29, False),
                                       (7, 30, True), (23, 59, True)]:
            stamp = datetime(2026, 1, 1, hour, minute, tzinfo=bot.ZONE).timestamp()
            self.assertEqual(bot.in_window(stamp), expected)

    @patch.dict(os.environ, {"TELEGRAM_CHAT_ID": ""})
    @patch.object(bot, "api")
    def test_subscription_and_delivery(self, api):
        db = bot.open_db(":memory:")
        notes = bot.load_notes()
        self.assertEqual(len(notes), 55)
        message = {"chat": {"type": "private", "id": 123}, "text": "/start"}
        bot.handle_message(db, "test", message, notes)
        noon = datetime(2026, 1, 1, 12, tzinfo=bot.ZONE).timestamp()
        db.execute("UPDATE subscribers SET due=0")
        db.commit()
        with patch.object(bot.time, "time", return_value=noon):
            bot.deliver(db, "test", notes, noon)
            bot.deliver(db, "test", notes, noon + 299)
        self.assertEqual(db.execute("SELECT position FROM subscribers").fetchone()[0], 1)
        message["text"] = "/stop"
        bot.handle_message(db, "test", message, notes)
        self.assertEqual(db.execute("SELECT active FROM subscribers").fetchone()[0], 0)
        db.close()


if __name__ == "__main__":
    unittest.main()

