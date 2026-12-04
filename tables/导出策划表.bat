@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === 正在编译并导出策划表 (T01..T08.csv) ===
node export-tables.mjs %*
if %errorlevel% neq 0 (
  echo.
  echo [失败] 策划表校验未通过，请查看上方错误提示。
  pause
  exit /b %errorlevel%
)
echo.
echo [完成] 策划表已编译并导出！
pause
