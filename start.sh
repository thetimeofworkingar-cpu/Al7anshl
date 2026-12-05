#!/usr/bin/env bash
# تشغيل البوت واللوحة معاً (لينكس / ماك)
cd "$(dirname "$0")"
npm run bot & BOT=$!
npm run start & WEB=$!
trap "kill $BOT $WEB" INT TERM
wait
