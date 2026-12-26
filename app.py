import csv
import io
import os
import random
import sqlite3
from datetime import datetime
from flask import Flask, jsonify, render_template, request, Response

app = Flask(__name__)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "investtrack.db")

# Predefined Python dictionary of simulated Indian stock prices (in ₹)
INITIAL_STOCK_PRICES = {
    "RELIANCE": {"name": "Reliance Industries", "sector": "Energy & Retail", "price": 2945.50},
    "TCS": {"name": "Tata Consultancy Services", "sector": "IT Services", "price": 4120.75},
    "INFY": {"name": "Infosys Limited", "sector": "IT Services", "price": 1865.40},
    "WIPRO": {"name": "Wipro Limited", "sector": "IT Services", "price": 542.80},
    "HDFCBANK": {"name": "HDFC Bank Limited", "sector": "Banking", "price": 1732.25},
    "SBIN": {"name": "State Bank of India", "sector": "Banking", "price": 845.60},
    "TATAMOTORS": {"name": "Tata Motors Limited", "sector": "Automobile", "price": 988.35},
    "ITC": {"name": "ITC Limited", "sector": "FMCG", "price": 476.90},
}

# Active simulated market prices dictionary (updated by simulator)
STOCK_PRICES = {
    symbol: {
        "symbol": symbol,
        "name": info["name"],
        "sector": info["sector"],
        "price": info["price"],
        "prev_price": info["price"],
        "change": 0.0,
        "change_pct": 0.0,
    }
    for symbol, info in INITIAL_STOCK_PRICES.items()
}


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS holdings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            name TEXT NOT NULL,
            quantity REAL NOT NULL,
            buy_price REAL NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            action TEXT NOT NULL,
            symbol TEXT NOT NULL,
            name TEXT NOT NULL,
            quantity REAL NOT NULL,
            price REAL NOT NULL,
            details TEXT,
            timestamp TEXT NOT NULL
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS market_prices (
            symbol TEXT PRIMARY KEY,
            price REAL NOT NULL,
            prev_price REAL NOT NULL,
            updated_at TEXT NOT NULL
        )
    """)
    # Sync persisted market prices if present
    rows = cursor.execute("SELECT symbol, price, prev_price FROM market_prices").fetchall()
    for row in rows:
        sym = row["symbol"]
        if sym in STOCK_PRICES:
            STOCK_PRICES[sym]["price"] = round(float(row["price"]), 2)
            STOCK_PRICES[sym]["prev_price"] = round(float(row["prev_price"]), 2)
            diff = STOCK_PRICES[sym]["price"] - STOCK_PRICES[sym]["prev_price"]
            pct = (diff / STOCK_PRICES[sym]["prev_price"] * 100) if STOCK_PRICES[sym]["prev_price"] else 0.0
            STOCK_PRICES[sym]["change"] = round(diff, 2)
            STOCK_PRICES[sym]["change_pct"] = round(pct, 2)
    # Seed market_prices table if empty
    if not rows:
        now = now_str()
        for sym, info in STOCK_PRICES.items():
            cursor.execute(
                "INSERT INTO market_prices (symbol, price, prev_price, updated_at) VALUES (?, ?, ?, ?)",
                (sym, info["price"], info["prev_price"], now),
            )
    conn.commit()
    conn.close()


def now_str():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def log_transaction(conn, action, symbol, name, quantity, price, details=""):
    conn.execute(
        """
        INSERT INTO transactions (action, symbol, name, quantity, price, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (action, symbol, name, round(float(quantity), 4), round(float(price), 2), details, now_str()),
    )


def calculate_holding_metrics(row):
    symbol = row["symbol"]
    quantity = float(row["quantity"])
    buy_price = float(row["buy_price"])
    market_info = STOCK_PRICES.get(symbol, {"price": buy_price, "sector": "Other", "name": row["name"]})
    current_price = float(market_info["price"])

    invested_value = round(quantity * buy_price, 2)
    current_value = round(quantity * current_price, 2)
    pnl = round(current_value - invested_value, 2)
    return_pct = round((pnl / invested_value) * 100, 2) if invested_value > 0 else 0.0

    return {
        "id": row["id"],
        "symbol": symbol,
        "name": row["name"],
        "sector": market_info.get("sector", "Equity"),
        "quantity": quantity,
        "buy_price": round(buy_price, 2),
        "current_price": round(current_price, 2),
        "invested_value": invested_value,
        "current_value": current_value,
        "pnl": pnl,
        "return_pct": return_pct,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def get_portfolio_data():
    conn = get_db()
    rows = conn.execute("SELECT * FROM holdings ORDER BY updated_at DESC").fetchall()
    conn.close()

    holdings = [calculate_holding_metrics(r) for r in rows]
    total_invested = round(sum(h["invested_value"] for h in holdings), 2)
    total_current = round(sum(h["current_value"] for h in holdings), 2)
    total_pnl = round(total_current - total_invested, 2)
    overall_return_pct = round((total_pnl / total_invested) * 100, 2) if total_invested > 0 else 0.0

    profitable_count = sum(1 for h in holdings if h["pnl"] >= 0)
    loss_count = sum(1 for h in holdings if h["pnl"] < 0)

    best_performer = max(holdings, key=lambda h: h["return_pct"]) if holdings else None
    worst_performer = min(holdings, key=lambda h: h["return_pct"]) if holdings else None

    return {
        "holdings": holdings,
        "summary": {
            "total_invested": total_invested,
            "total_current": total_current,
            "total_pnl": total_pnl,
            "overall_return_pct": overall_return_pct,
            "total_holdings": len(holdings),
            "profitable_count": profitable_count,
            "loss_count": loss_count,
            "best_performer": best_performer,
            "worst_performer": worst_performer,
        },
        "market": list(STOCK_PRICES.values()),
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/portfolio", methods=["GET"])
def api_portfolio():
    return jsonify(get_portfolio_data())


@app.route("/api/market", methods=["GET"])
def api_market():
    return jsonify({"market": list(STOCK_PRICES.values()), "simulated": True})


@app.route("/api/market/simulate", methods=["POST"])
def api_simulate_market():
    now = now_str()
    conn = get_db()
    for sym, info in STOCK_PRICES.items():
        prev = info["price"]
        # Realistic simulated swing between -4.5% and +4.8%
        pct_move = random.uniform(-0.045, 0.048)
        new_price = max(10.0, round(prev * (1 + pct_move), 2))
        diff = round(new_price - prev, 2)
        change_pct = round((diff / prev) * 100, 2) if prev else 0.0

        info["prev_price"] = prev
        info["price"] = new_price
        info["change"] = diff
        info["change_pct"] = change_pct

        conn.execute(
            """
            INSERT INTO market_prices (symbol, price, prev_price, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(symbol) DO UPDATE SET
                price = excluded.price,
                prev_price = excluded.prev_price,
                updated_at = excluded.updated_at
            """,
            (sym, new_price, prev, now),
        )
    conn.commit()
    conn.close()
    return jsonify({
        "message": "Simulated market prices updated successfully.",
        "simulated_at": now,
        **get_portfolio_data(),
    })


@app.route("/api/holdings", methods=["POST"])
def api_add_holding():
    data = request.get_json(silent=True) or {}
    symbol = str(data.get("symbol", "")).strip().upper()
    if symbol not in STOCK_PRICES:
        return jsonify({"error": "Please select a valid stock from the list."}), 400

    try:
        quantity = float(data.get("quantity", 0))
        buy_price = float(data.get("buy_price", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Quantity and purchase price must be valid numbers."}), 400

    if quantity <= 0:
        return jsonify({"error": "Quantity must be greater than 0."}), 400
    if buy_price <= 0:
        return jsonify({"error": "Purchase price must be greater than ₹0."}), 400

    name = STOCK_PRICES[symbol]["name"]
    now = now_str()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO holdings (symbol, name, quantity, buy_price, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (symbol, name, round(quantity, 4), round(buy_price, 2), now, now),
    )
    holding_id = cursor.lastrowid
    log_transaction(
        conn,
        "ADD",
        symbol,
        name,
        quantity,
        buy_price,
        f"Added {quantity:g} shares @ ₹{buy_price:,.2f}",
    )
    conn.commit()
    conn.close()

    return jsonify({"message": f"Added {name} ({symbol}) to your portfolio.", "id": holding_id, **get_portfolio_data()}), 201


@app.route("/api/holdings/<int:holding_id>", methods=["PUT"])
def api_update_holding(holding_id):
    data = request.get_json(silent=True) or {}
    symbol = str(data.get("symbol", "")).strip().upper()
    if symbol not in STOCK_PRICES:
        return jsonify({"error": "Please select a valid stock from the list."}), 400

    try:
        quantity = float(data.get("quantity", 0))
        buy_price = float(data.get("buy_price", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Quantity and purchase price must be valid numbers."}), 400

    if quantity <= 0:
        return jsonify({"error": "Quantity must be greater than 0."}), 400
    if buy_price <= 0:
        return jsonify({"error": "Purchase price must be greater than ₹0."}), 400

    name = STOCK_PRICES[symbol]["name"]
    now = now_str()

    conn = get_db()
    existing = conn.execute("SELECT * FROM holdings WHERE id = ?", (holding_id,)).fetchone()
    if not existing:
        conn.close()
        return jsonify({"error": "Stock holding not found."}), 404

    conn.execute(
        """
        UPDATE holdings
        SET symbol = ?, name = ?, quantity = ?, buy_price = ?, updated_at = ?
        WHERE id = ?
        """,
        (symbol, name, round(quantity, 4), round(buy_price, 2), now, holding_id),
    )
    log_transaction(
        conn,
        "EDIT",
        symbol,
        name,
        quantity,
        buy_price,
        f"Updated from {existing['quantity']:g} @ ₹{existing['buy_price']:,.2f} to {quantity:g} @ ₹{buy_price:,.2f}",
    )
    conn.commit()
    conn.close()

    return jsonify({"message": f"Updated {name} ({symbol}).", **get_portfolio_data()})


@app.route("/api/holdings/<int:holding_id>", methods=["DELETE"])
def api_delete_holding(holding_id):
    conn = get_db()
    existing = conn.execute("SELECT * FROM holdings WHERE id = ?", (holding_id,)).fetchone()
    if not existing:
        conn.close()
        return jsonify({"error": "Stock holding not found."}), 404

    conn.execute("DELETE FROM holdings WHERE id = ?", (holding_id,))
    log_transaction(
        conn,
        "DELETE",
        existing["symbol"],
        existing["name"],
        existing["quantity"],
        existing["buy_price"],
        f"Deleted {existing['quantity']:g} shares @ ₹{existing['buy_price']:,.2f}",
    )
    conn.commit()
    conn.close()

    return jsonify({"message": f"Removed {existing['name']} ({existing['symbol']}) from portfolio.", **get_portfolio_data()})


@app.route("/api/transactions", methods=["GET"])
def api_transactions():
    conn = get_db()
    rows = conn.execute("SELECT * FROM transactions ORDER BY id DESC").fetchall()
    conn.close()
    txs = [
        {
            "id": r["id"],
            "action": r["action"],
            "symbol": r["symbol"],
            "name": r["name"],
            "quantity": r["quantity"],
            "price": r["price"],
            "details": r["details"] or "",
            "timestamp": r["timestamp"],
        }
        for r in rows
    ]
    return jsonify({"transactions": txs})


@app.route("/api/demo", methods=["POST"])
def api_load_demo():
    demo_entries = [
        ("RELIANCE", 10, 2720.00),
        ("TCS", 5, 3890.00),
        ("INFY", 15, 1920.00),
        ("HDFCBANK", 12, 1610.00),
        ("TATAMOTORS", 20, 895.00),
        ("ITC", 40, 445.00),
    ]
    conn = get_db()
    conn.execute("DELETE FROM holdings")
    now = now_str()
    for sym, qty, price in demo_entries:
        name = STOCK_PRICES[sym]["name"]
        conn.execute(
            """
            INSERT INTO holdings (symbol, name, quantity, buy_price, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (sym, name, qty, price, now, now),
        )
        log_transaction(conn, "ADD", sym, name, qty, price, f"Demo portfolio: {qty} shares @ ₹{price:,.2f}")
    conn.commit()
    conn.close()
    return jsonify({"message": "Demo portfolio loaded with 6 Indian stocks.", **get_portfolio_data()})


@app.route("/api/reset", methods=["POST"])
def api_reset_portfolio():
    conn = get_db()
    conn.execute("DELETE FROM holdings")
    conn.execute("DELETE FROM transactions")
    now = now_str()
    for sym, info in INITIAL_STOCK_PRICES.items():
        STOCK_PRICES[sym]["price"] = info["price"]
        STOCK_PRICES[sym]["prev_price"] = info["price"]
        STOCK_PRICES[sym]["change"] = 0.0
        STOCK_PRICES[sym]["change_pct"] = 0.0
        conn.execute(
            """
            INSERT INTO market_prices (symbol, price, prev_price, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(symbol) DO UPDATE SET
                price = excluded.price,
                prev_price = excluded.prev_price,
                updated_at = excluded.updated_at
            """,
            (sym, info["price"], info["price"], now),
        )
    conn.commit()
    conn.close()
    return jsonify({"message": "Portfolio and transaction history have been reset.", **get_portfolio_data()})


@app.route("/api/report/csv", methods=["GET"])
def api_report_csv():
    data = get_portfolio_data()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["InvestTrack - Smart Stock Portfolio Manager (Simulated Data)"])
    writer.writerow(["Generated At", now_str()])
    writer.writerow([])
    writer.writerow([
        "Symbol", "Stock Name", "Sector", "Quantity",
        "Purchase Price (INR)", "Simulated Current Price (INR)",
        "Invested Value (INR)", "Current Value (INR)",
        "Profit / Loss (INR)", "Return (%)",
    ])
    for h in data["holdings"]:
        writer.writerow([
            h["symbol"], h["name"], h["sector"], h["quantity"],
            f"{h['buy_price']:.2f}", f"{h['current_price']:.2f}",
            f"{h['invested_value']:.2f}", f"{h['current_value']:.2f}",
            f"{h['pnl']:.2f}", f"{h['return_pct']:.2f}",
        ])
    s = data["summary"]
    writer.writerow([])
    writer.writerow(["SUMMARY"])
    writer.writerow(["Total Invested (INR)", f"{s['total_invested']:.2f}"])
    writer.writerow(["Current Value (INR)", f"{s['total_current']:.2f}"])
    writer.writerow(["Total Profit / Loss (INR)", f"{s['total_pnl']:.2f}"])
    writer.writerow(["Overall Return (%)", f"{s['overall_return_pct']:.2f}"])
    writer.writerow(["Total Holdings", s["total_holdings"]])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=InvestTrack_Portfolio_Report.csv"},
    )


@app.route("/api/report/txt", methods=["GET"])
def api_report_txt():
    data = get_portfolio_data()
    s = data["summary"]
    lines = [
        "=" * 72,
        "  INVESTTRACK - SMART STOCK PORTFOLIO MANAGER",
        "  CodeAlpha Python Programming Internship | Task 2",
        "  Note: Educational Simulator - All prices are SIMULATED data",
        "=" * 72,
        f"Generated At       : {now_str()}",
        f"Total Holdings     : {s['total_holdings']}",
        f"Total Invested     : INR {s['total_invested']:,.2f}",
        f"Current Value      : INR {s['total_current']:,.2f}",
        f"Total Profit/Loss  : INR {s['total_pnl']:+,.2f}",
        f"Overall Return     : {s['overall_return_pct']:+.2f}%",
        "-" * 72,
        f"{'SYMBOL':<12} {'QTY':>6} {'BUY':>10} {'CURR':>10} {'INVESTED':>12} {'P&L':>12} {'RET%':>7}",
        "-" * 72,
    ]
    if not data["holdings"]:
        lines.append("  No stock holdings in portfolio.")
    else:
        for h in data["holdings"]:
            lines.append(
                f"{h['symbol']:<12} {h['quantity']:>6g} {h['buy_price']:>10,.2f} "
                f"{h['current_price']:>10,.2f} {h['invested_value']:>12,.2f} "
                f"{h['pnl']:>+12,.2f} {h['return_pct']:>+6.2f}%"
            )
    lines.extend(["=" * 72, "End of Report"])
    return Response(
        "\n".join(lines),
        mimetype="text/plain",
        headers={"Content-Disposition": "attachment; filename=InvestTrack_Portfolio_Report.txt"},
    )


if __name__ == "__main__":
    init_db()
    app.run(debug=True, host="127.0.0.1", port=5000)
