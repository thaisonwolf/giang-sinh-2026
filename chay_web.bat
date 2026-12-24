@echo off
title Giang Sinh Cho Be In - Web Server
echo Dang khoi dong web Giang Sinh cho Be In...
echo Trinh duyet se tu mo tai http://localhost:8000
echo (Giu cua so nay mo khi dang xem web, nhan Ctrl+C de tat)
start "" http://localhost:8000
python -m http.server 8000
