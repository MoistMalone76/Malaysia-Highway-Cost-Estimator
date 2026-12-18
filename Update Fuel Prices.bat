@echo off
cd /d "%~dp0"
echo Fetching this week's fuel prices from data.gov.my ...
echo.
python update_fuel_prices.py
echo.
pause
