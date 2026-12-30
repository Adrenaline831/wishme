FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir tzdata
COPY main.html telegram_bot.py ./
ENV BOT_DB=/data/bot.sqlite3
VOLUME /data
CMD ["python", "-u", "telegram_bot.py"]

