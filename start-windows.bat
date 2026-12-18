@echo off
cd /d "%~dp0"
py -3 server.py --open || python server.py --open
pause
