"""
Portfolio Optimization Engine
Uses PuLP to solve the LP problem and extract sensitivity analysis data.
"""
from pulp import *
import json


def solve_portfolio(params: dict) -> dict:
    """
    Solve the portfolio optimization LP problem.
    
    params = {
        "budget": float,           # Total budget in DT
        "assets": [
            {
                "name": str,
                "return_rate": float,   # Expected return % (e.g., 0.15 = 15%)
                "max_allocation": float, # Max investment allowed
                "min_allocation": float, # Min investment (0 if optional)
                "risk_weight": float,    # Risk coefficient
            }
        ],
        "max_risk": float,          # Max total risk score
    }
    """
    budget = params["budget"]
    assets = params["assets"]
    max_risk = params.get("max_risk", budget * 0.5)
    n = len(assets)

    # --- Create LP Problem ---
    prob = LpProblem("Portfolio_Optimization", LpMaximize)

    # Decision variables: x_i = amount invested in asset i
    x = [
        LpVariable(
            f"x_{i}",
            lowBound=assets[i].get("min_allocation", 0),
            upBound=assets[i].get("max_allocation", budget),
            cat="Continuous"
        )
        for i in range(n)
    ]

    # --- Objective Function: Maximize total profit ---
    prob += lpSum([assets[i]["return_rate"] * x[i] for i in range(n)]), "Total_Profit"

    # --- Constraints ---
    # 1. Budget constraint
    budget_constraint = lpSum(x) <= budget
    prob += budget_constraint, "Budget"

    # 2. Risk constraint
    risk_constraint = lpSum([assets[i]["risk_weight"] * x[i] for i in range(n)]) <= max_risk
    prob += risk_constraint, "Risk_Limit"

    # 3. Min allocations are already embedded in variable bounds

    # --- Solve ---
    solver = PULP_CBC_CMD(msg=0)
    status = prob.solve(solver)

    if LpStatus[prob.status] not in ["Optimal", "Feasible"]:
        return {"error": f"No optimal solution found. Status: {LpStatus[prob.status]}"}

    # --- Extract Results ---
    allocations = []
    total_invested = 0
    total_profit = 0

    for i in range(n):
        amount = value(x[i]) or 0
        profit = amount * assets[i]["return_rate"]
        total_invested += amount
        total_profit += profit
        allocations.append({
            "name": assets[i]["name"],
            "amount": round(amount, 2),
            "return_rate": assets[i]["return_rate"],
            "profit": round(profit, 2),
            "percentage": 0,  # calculated below
            "min_allocation": assets[i].get("min_allocation", 0),
            "max_allocation": assets[i].get("max_allocation", budget),
            "risk_weight": assets[i]["risk_weight"],
        })

    # Calculate portfolio percentages
    for a in allocations:
        a["percentage"] = round((a["amount"] / budget * 100), 2) if budget > 0 else 0

    # --- Sensitivity Analysis ---
    # Shadow prices (dual values) for constraints
    shadow_prices = {}
    for name, constraint in prob.constraints.items():
        shadow_prices[name] = constraint.pi if constraint.pi is not None else 0

    # Reduced costs for variables
    reduced_costs = []
    for i in range(n):
        rc = x[i].dj if x[i].dj is not None else 0
        reduced_costs.append({
            "name": assets[i]["name"],
            "reduced_cost": round(rc, 6),
            "in_solution": value(x[i]) > assets[i].get("min_allocation", 0) + 0.01
        })

    # Allowable ranges (sensitivity ranges for objective coefficients)
    # We compute these by perturbation analysis
    allowable_ranges = compute_allowable_ranges(assets, x, prob, budget, max_risk)

    # Build strategic recommendations
    recommendations = build_recommendations(
        allocations, shadow_prices, reduced_costs, allowable_ranges,
        budget, max_risk, total_profit
    )

    return {
        "status": LpStatus[prob.status],
        "total_profit": round(total_profit, 2),
        "total_invested": round(total_invested, 2),
        "remaining_budget": round(budget - total_invested, 2),
        "total_return_rate": round((total_profit / budget * 100), 2) if budget > 0 else 0,
        "allocations": allocations,
        "sensitivity": {
            "shadow_prices": shadow_prices,
            "reduced_costs": reduced_costs,
            "allowable_ranges": allowable_ranges,
        },
        "recommendations": recommendations,
    }


def compute_allowable_ranges(assets, x_vars, prob, budget, max_risk, delta=0.001):
    """
    Compute allowable increase/decrease for each objective coefficient
    while maintaining current basis (simplified perturbation approach).
    """
    ranges = []
    current_solution = [value(v) or 0 for v in x_vars]

    for i, asset in enumerate(assets):
        r0 = asset["return_rate"]
        
        # Binary search for upper bound
        lo, hi = r0, r0 * 5
        for _ in range(30):
            mid = (lo + hi) / 2
            new_rates = [assets[j]["return_rate"] if j != i else mid for j in range(len(assets))]
            new_sol = quick_solve(assets, new_rates, budget, max_risk)
            if new_sol is None:
                hi = mid
            else:
                # Check if basis changed significantly
                basis_stable = all(
                    abs((new_sol[j] or 0) - current_solution[j]) < 1.0
                    for j in range(len(assets))
                )
                if basis_stable:
                    lo = mid
                else:
                    hi = mid

        upper_limit = round(lo, 4)

        # Binary search for lower bound
        lo2, hi2 = max(0, r0 * 0.01), r0
        for _ in range(30):
            mid = (lo2 + hi2) / 2
            new_rates = [assets[j]["return_rate"] if j != i else mid for j in range(len(assets))]
            new_sol = quick_solve(assets, new_rates, budget, max_risk)
            if new_sol is None:
                lo2 = mid
            else:
                basis_stable = all(
                    abs((new_sol[j] or 0) - current_solution[j]) < 1.0
                    for j in range(len(assets))
                )
                if basis_stable:
                    hi2 = mid
                else:
                    lo2 = mid

        lower_limit = round(hi2, 4)

        ranges.append({
            "name": asset["name"],
            "current_rate": r0,
            "lower_limit": lower_limit,
            "upper_limit": upper_limit,
            "allowable_decrease": round(r0 - lower_limit, 4),
            "allowable_increase": round(upper_limit - r0, 4),
        })

    return ranges


def quick_solve(assets, return_rates, budget, max_risk):
    """Lightweight LP solve for sensitivity computation."""
    prob = LpProblem("Quick", LpMaximize)
    n = len(assets)
    x = [
        LpVariable(f"qx_{i}", lowBound=assets[i].get("min_allocation", 0),
                   upBound=assets[i].get("max_allocation", budget))
        for i in range(n)
    ]
    prob += lpSum([return_rates[i] * x[i] for i in range(n)])
    prob += lpSum(x) <= budget
    prob += lpSum([assets[i]["risk_weight"] * x[i] for i in range(n)]) <= max_risk
    prob.solve(PULP_CBC_CMD(msg=0))
    if LpStatus[prob.status] != "Optimal":
        return None
    return [value(x[i]) for i in range(n)]


def build_recommendations(allocations, shadow_prices, reduced_costs, allowable_ranges,
                           budget, max_risk, total_profit):
    """Generate strategic textual recommendations based on sensitivity data."""
    recs = []

    # Shadow price analysis
    budget_sp = shadow_prices.get("Budget", 0)
    risk_sp = shadow_prices.get("Risk_Limit", 0)

    if budget_sp > 0:
        extra_100 = round(budget_sp * 100, 2)
        recs.append({
            "type": "opportunity",
            "icon": "💰",
            "title": "Augmenter le Capital",
            "body": f"Chaque 100 DT supplémentaire ajouté au budget générerait environ {extra_100} DT de profit additionnel (Prix Dual Budget = {round(budget_sp, 4)}).",
            "action": "Envisagez d'augmenter votre capital d'investissement."
        })

    if risk_sp < 0:
        recs.append({
            "type": "warning",
            "icon": "⚠️",
            "title": "Contrainte de Risque Active",
            "body": f"La limite de risque est contraignante (Prix Dual = {round(risk_sp, 4)}). Assouplir cette contrainte pourrait améliorer le profit.",
            "action": "Réévaluez votre tolérance au risque pour débloquer du rendement."
        })

    # Reduced cost analysis (non-basic variables)
    for rc_info in reduced_costs:
        if not rc_info["in_solution"] and abs(rc_info["reduced_cost"]) > 0.0001:
            needed_increase = round(abs(rc_info["reduced_cost"]) * 100, 2)
            recs.append({
                "type": "info",
                "icon": "📊",
                "title": f"Actif Non Sélectionné: {rc_info['name']}",
                "body": f"Coût Réduit = {rc_info['reduced_cost']:.4f}. Le taux de rendement de {rc_info['name']} devrait augmenter de {needed_increase}% pour qu'il soit inclus dans le portefeuille optimal.",
                "action": f"Surveillez {rc_info['name']} — il deviendra intéressant si son rendement s'améliore."
            })

    # Allowable ranges
    for ar in allowable_ranges:
        for alloc in allocations:
            if alloc["name"] == ar["name"] and alloc["amount"] > 0:
                recs.append({
                    "type": "range",
                    "icon": "📈",
                    "title": f"Plage d'Optimalité: {ar['name']}",
                    "body": f"La stratégie actuelle reste optimale tant que le rendement de {ar['name']} reste entre {ar['lower_limit']*100:.1f}% et {ar['upper_limit']*100:.1f}% (actuellement {ar['current_rate']*100:.1f}%).",
                    "action": "Pas besoin de réviser votre stratégie dans cette plage."
                })

    if not recs:
        recs.append({
            "type": "success",
            "icon": "✅",
            "title": "Portefeuille Optimal",
            "body": "Votre portefeuille est parfaitement optimisé selon les paramètres définis.",
            "action": "Maintenez la stratégie actuelle."
        })

    return recs