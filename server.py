"""
Portfolio Optimizer - Flask Server
Lancer depuis la racine du projet: python server.py
"""
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os, sys

# Chemin absolu basé sur l'emplacement de CE fichier (server.py)
BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
FRONTEND    = os.path.join(BASE_DIR, 'frontend')

sys.path.insert(0, BASE_DIR)
from solver import solve_portfolio

app = Flask(__name__, static_folder=FRONTEND, static_url_path='')
CORS(app)

PRESETS = {
    "conservateur": {
        "budget": 10000, "max_risk": 3000,
        "assets": [
            {"name": "Actions Tech (NASDAQ)", "return_rate": 0.12, "min_allocation": 500,  "max_allocation": 5000, "risk_weight": 0.20},
            {"name": "E-Commerce (ETF)",       "return_rate": 0.09, "min_allocation": 500,  "max_allocation": 4000, "risk_weight": 0.15},
            {"name": "Bitcoin (BTC)",           "return_rate": 0.25, "min_allocation": 100,  "max_allocation": 2000, "risk_weight": 0.60},
        ]
    },
    "equilibre": {
        "budget": 10000, "max_risk": 5000,
        "assets": [
            {"name": "Actions Tech (NASDAQ)", "return_rate": 0.15, "min_allocation": 500,  "max_allocation": 5000, "risk_weight": 0.25},
            {"name": "E-Commerce (ETF)",       "return_rate": 0.10, "min_allocation": 300,  "max_allocation": 4000, "risk_weight": 0.18},
            {"name": "Bitcoin (BTC)",           "return_rate": 0.35, "min_allocation": 100,  "max_allocation": 3000, "risk_weight": 0.65},
        ]
    },
    "agressif": {
        "budget": 10000, "max_risk": 8000,
        "assets": [
            {"name": "Actions Tech (NASDAQ)", "return_rate": 0.18, "min_allocation": 200,  "max_allocation": 5000, "risk_weight": 0.30},
            {"name": "E-Commerce (ETF)",       "return_rate": 0.12, "min_allocation": 100,  "max_allocation": 3000, "risk_weight": 0.20},
            {"name": "Bitcoin (BTC)",           "return_rate": 0.50, "min_allocation": 100,  "max_allocation": 6000, "risk_weight": 0.70},
        ]
    }
}

@app.route('/')
def index():
    return send_from_directory(FRONTEND, 'index.html')

@app.route('/api/optimize', methods=['POST'])
def optimize():
    try:
        data = request.get_json()
        result = solve_portfolio(data)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/preset/<name>')
def get_preset(name):
    return jsonify(PRESETS[name]) if name in PRESETS else (jsonify({"error": "Not found"}), 404)

@app.route('/api/presets')
def list_presets():
    return jsonify(list(PRESETS.keys()))

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5050))
    print(f"\n🚀  PortfolioAI  →  http://localhost:{port}\n")
    app.run(debug=True, port=port, host='0.0.0.0')
