@echo off
rem Bấm đúp để mở giao diện. Đóng cửa sổ này để tắt.
cd /d "%~dp0"
start "" http://127.0.0.1:4310
node ui\server.mjs
pause
