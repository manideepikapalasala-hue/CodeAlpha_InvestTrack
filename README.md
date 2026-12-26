# InvestTrack – Smart Stock Portfolio Manager

**CodeAlpha Python Programming Internship – Task 2: Stock Portfolio Tracker**

InvestTrack is a full-stack educational stock portfolio simulator built with **Python Flask**, **SQLite**, **HTML/CSS/JavaScript**, and **Chart.js**. It allows users to track Indian stock holdings in **₹ (INR)**, simulate live market price changes, visualize analytics with interactive charts, inspect transaction history, and export reports.

> **Educational Disclaimer:** This application is an **educational stock portfolio simulator**. All stock prices are **simulated data** stored in a Python dictionary. No paid APIs, real money, trading accounts, or actual stock purchases are used.

---

## Features

1. **Dashboard**: Total invested amount, current portfolio value, total profit & loss, overall return percentage, and total stock holdings in Indian Rupees (`₹`).
2. **Stock Portfolio Management**: Add, edit, and delete holdings with automatic Python-side calculations for investment value, current value, P&L, and return %. Includes search, sorting, and filtering.
3. **Stock Market Simulator**: Includes **Reliance**, **TCS**, **Infosys**, **Wipro**, **HDFC Bank**, **SBI**, **Tata Motors**, and **ITC** with one-click simulated market price updates.
4. **Interactive Analytics (Chart.js)**: Portfolio allocation doughnut chart, investment vs. current value bar chart, and profit & loss chart with interactive tooltips.
5. **Transaction History**: Persistent audit log of all stock additions, edits, and deletions with timestamps, search, and filters.
6. **Reports**: Download portfolio reports in **CSV** and **TXT** formats, plus a printable portfolio summary.
7. **Additional Features**: Light & Dark mode, full-screen mode, one-click Demo Portfolio, Reset Portfolio with confirmation, toast notifications, Help & How to Use, and About Project sections.

---

## Setup & Run Locally

```bash
# Install dependencies
pip install -r requirements.txt

# Run the application
python app.py
```

Open your browser at `http://127.0.0.1:5000`.
