@echo off
setlocal
pushd "%~dp0" || (
    echo Loi: Khong mo duoc thu muc chua cai-dat.cmd.
    pause
    exit /b 1
)

set "loi=Can Node.js phien ban 20 tro len. Hay cai Node.js LTS roi thu lai."
node -e "process.exit(parseInt(process.versions.node, 10) >= 20 ? 0 : 1)" || goto :loi
set "loi=Khong chay duoc npm. Hay kiem tra cai dat Node.js va PATH."
call npm --version >nul || goto :loi

echo [1/3] Dang cai thu vien cho pipeline\tools...
set "loi=Khong cai duoc thu vien cho pipeline\tools."
call npm ci --no-audit --no-fund --prefix "pipeline\tools" || goto :loi

echo [2/3] Dang cai thu vien cho ui...
set "loi=Khong cai duoc thu vien cho ui."
call npm ci --no-audit --no-fund --prefix "ui" || goto :loi

echo [3/3] Dang kiem tra cau hinh Codex...
set "loi=Kiem tra cau hinh Codex that bai. Xem chi tiet o tren."
node pipeline\tools\sync-codex.mjs --check || goto :loi

echo Cai dat thanh cong. Bam dup mo-giao-dien.cmd de bat dau.
popd
pause
exit /b 0

:loi
set "maLoi=%errorlevel%"
echo Loi: %loi%
popd
pause
exit /b %maLoi%
