@echo off
rem Mở Codex làm agent điều phối của bộ này. Bấm đúp, hoặc chạy trong terminal.
rem Tham số thêm được chuyển cho codex, ví dụ:  mo-codex.cmd resume --last
cd /d "%~dp0"
node pipeline\tools\codex.mjs %*
if errorlevel 1 pause
