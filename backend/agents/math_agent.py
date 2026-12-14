"""SymPy-powered Step-by-Step Math Solver Agent for QuantumSage AI Assistant."""

import re
from typing import Any, Dict, List, Optional

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    standard_transformations,
)

TRANSFORMATIONS = standard_transformations + (
    implicit_multiplication_application,
    convert_xor,
)

SAFE_LOCALS: Dict[str, Any] = {
    "x": sp.Symbol("x"),
    "y": sp.Symbol("y"),
    "z": sp.Symbol("z"),
    "t": sp.Symbol("t"),
    "n": sp.Symbol("n"),
    "k": sp.Symbol("k"),
    "pi": sp.pi,
    "e": sp.E,
    "i": sp.I,
    "I": sp.I,
    "sqrt": sp.sqrt,
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "asin": sp.asin,
    "acos": sp.acos,
    "atan": sp.atan,
    "log": sp.log,
    "ln": sp.ln,
    "exp": sp.exp,
    "abs": sp.Abs,
    "factorial": sp.factorial,
}


def _clean_math_text(raw: str) -> str:
    """Normalize natural-language math phrasing into SymPy-friendly expression text."""
    text = raw.strip()
    # Replace unicode math operators
    text = text.replace("×", "*").replace("÷", "/").replace("−", "-").replace("²", "^2").replace("³", "^3")
    # Convert percentage phrasing: "15% of 200" -> "(15/100)*200"
    text = re.sub(r"(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)", r"((\1/100)*(\2))", text, flags=re.IGNORECASE)
    text = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", text)
    # Replace factorial n! -> factorial(n)
    text = re.sub(r"\b(\d+)\s*!", r"factorial(\1)", text)
    return text


def _parse_sympy(expr_str: str) -> sp.Expr:
    cleaned = _clean_math_text(expr_str)
    return parse_expr(cleaned, local_dict=SAFE_LOCALS, transformations=TRANSFORMATIONS)


def _format_num(val: sp.Basic) -> str:
    try:
        num = complex(val.evalf())
        if abs(num.imag) < 1e-12:
            r = num.real
            if abs(r - round(r)) < 1e-10:
                return str(int(round(r)))
            return f"{r:.6g}"
    except Exception:
        pass
    return str(val)


def looks_like_math_query(message: str) -> bool:
    """Detect whether a user prompt is a mathematical calculation, equation, calculus, or matrix question."""
    text = message.lower().strip()

    # Exclude explicit quantum simulator prompts
    if any(k in text for k in ["bell state", "ghz", "qaoa", "vqe", "max-cut", "maxcut", "quantum circuit", "classifier", "qiskit", "pennylane"]):
        return False

    math_keywords = [
        "solve ", "calculate ", "compute ", "evaluate ", "simplify ", "factor ", "expand ",
        "derivative", "differentiate", "d/dx", "integral", "integrate", "antiderivative",
        "limit of", "eigenvalue", "eigenvector", "determinant", "matrix", "quadratic",
        "square root", "sqrt", "factorial", "percentage", "% of", "roots of",
    ]
    if any(k in text for k in math_keywords):
        return True

    # Equation like "2x + 5 = 15" or "x^2 - 4 = 0"
    if "=" in text and re.search(r"[0-9a-zA-Z]\s*=\s*[-+0-9a-zA-Z(]", text):
        return True

    # Arithmetic expression like "25 * 4 + 10", "what is 12 + 8?", "15/3", "2^10"
    stripped = re.sub(r"^(what is|what's|whats|calc|find|tell me)\s+", "", text).rstrip("?.! ")
    if re.search(r"\d", stripped) and re.search(r"[\+\-\*/\^]", stripped):
        # Make sure it's mostly math tokens and not prose like "covid-19 in 2024"
        if re.fullmatch(r"[\d\s\.\+\-\*/\^\(\)xyzabcpietlogsincoqrtabs!,]+", stripped):
            return True

    return False


class MathAgent:
    """Solves arithmetic, algebra, calculus, and matrix problems step-by-step using SymPy."""

    name = "QuantumSage Math & Reasoning Agent"

    def solve(self, message: str) -> Dict[str, Any]:
        """Parse and solve mathematical query, returning structured steps and final answer."""
        text = message.strip()
        low = text.lower()

        try:
            # 1. Matrix operations: eigenvalues, determinant, inverse
            matrix_match = re.search(r"(\[\s*\[.*\]\s*\])", text)
            if matrix_match and any(k in low for k in ["eigen", "det", "inverse", "matrix", "rank", "transpose"]):
                mat_list = sp.sympify(matrix_match.group(1))
                mat = sp.Matrix(mat_list)
                steps: List[str] = [f"**Input Matrix:** `{mat.tolist()}` ({mat.rows}×{mat.cols})"]
                if "eigen" in low:
                    eigs = mat.eigenvals()
                    formatted = {str(k): v for k, v in eigs.items()}
                    steps.append(f"**Characteristic Polynomial:** `{sp.factor(mat.charpoly().as_expr())}`")
                    steps.append(f"**Eigenvalues (value: multiplicity):** `{formatted}`")
                    answer = f"Eigenvalues: {formatted}"
                elif "det" in low:
                    det_val = mat.det()
                    steps.append(f"**Determinant:** `{det_val}`")
                    answer = f"Determinant = {det_val}"
                elif "inverse" in low:
                    inv = mat.inv()
                    steps.append(f"**Inverse Matrix:** `{inv.tolist()}`")
                    answer = f"Inverse = {inv.tolist()}"
                else:
                    steps.append(f"**Determinant:** `{mat.det()}`, **Trace:** `{mat.trace()}`, **Rank:** `{mat.rank()}`")
                    answer = f"Det={mat.det()}, Trace={mat.trace()}, Rank={mat.rank()}"
                return {"success": True, "answer": answer, "steps": steps, "latex": sp.latex(mat)}

            # 2. Derivatives
            deriv_match = re.search(
                r"(?:derivative of|differentiate|d/dx|find d/d([a-z]) of)\s+(.+)",
                low,
            )
            if deriv_match:
                var_name = deriv_match.group(1) or "x"
                raw_expr = text[deriv_match.start(2) :].strip().rstrip("?.")
                var = sp.Symbol(var_name)
                expr = _parse_sympy(raw_expr)
                diff_expr = sp.diff(expr, var)
                simplified = sp.simplify(diff_expr)
                steps = [
                    f"**Function:** $f({var}) = {sp.latex(expr)}$",
                    f"**Differentiate with respect to ${var}$:** $\\frac{{d}}{{d{var}}}\\left({sp.latex(expr)}\\right)$",
                    f"**Derivative Result:** ${sp.latex(simplified)}$ (`{simplified}`)",
                ]
                return {"success": True, "answer": str(simplified), "steps": steps, "latex": sp.latex(simplified)}

            # 3. Integrals (definite and indefinite)
            int_def_match = re.search(
                r"(?:integral of|integrate)\s+(.+?)\s+from\s+([^\s]+)\s+to\s+([^\s?.]+)",
                low,
            )
            if int_def_match:
                raw_expr = int_def_match.group(1).strip()
                a_expr = _parse_sympy(int_def_match.group(2))
                b_expr = _parse_sympy(int_def_match.group(3))
                x = sp.Symbol("x")
                expr = _parse_sympy(raw_expr)
                antideriv = sp.integrate(expr, x)
                val = sp.integrate(expr, (x, a_expr, b_expr))
                steps = [
                    f"**Integrand:** ${sp.latex(expr)}$ on $[{sp.latex(a_expr)}, {sp.latex(b_expr)}]$",
                    f"**Antiderivative:** $F(x) = {sp.latex(antideriv)}$",
                    f"**Evaluate $F({sp.latex(b_expr)}) - F({sp.latex(a_expr)})$:** `${sp.latex(val)}$` (≈ `{_format_num(val)}`)",
                ]
                return {"success": True, "answer": str(val), "steps": steps, "latex": sp.latex(val)}

            int_indef_match = re.search(r"(?:integral of|integrate|antiderivative of)\s+(.+)", low)
            if int_indef_match:
                raw_expr = text[int_indef_match.start(1) :].strip().rstrip("?.")
                raw_expr = re.sub(r"\s*dx$", "", raw_expr, flags=re.IGNORECASE)
                x = sp.Symbol("x")
                expr = _parse_sympy(raw_expr)
                antideriv = sp.integrate(expr, x)
                steps = [
                    f"**Integrand:** $\\int \\left({sp.latex(expr)}\\right)\\,dx$",
                    f"**Indefinite Integral:** `${sp.latex(antideriv)} + C$` (`{antideriv} + C`)",
                ]
                return {"success": True, "answer": f"{antideriv} + C", "steps": steps, "latex": f"{sp.latex(antideriv)} + C"}

            # 4. Limit
            lim_match = re.search(r"limit of\s+(.+?)\s+as\s+([a-z])\s*(?:->|approaches|to)\s*([^\s?.]+)", low)
            if lim_match:
                expr = _parse_sympy(lim_match.group(1))
                var = sp.Symbol(lim_match.group(2))
                pt_str = lim_match.group(3)
                pt = sp.oo if pt_str in {"inf", "infinity", "oo"} else _parse_sympy(pt_str)
                lim_val = sp.limit(expr, var, pt)
                steps = [
                    f"**Expression:** $\\lim_{{{var} \\to {sp.latex(pt)}}} {sp.latex(expr)}$",
                    f"**Limit Value:** `{lim_val}`",
                ]
                return {"success": True, "answer": str(lim_val), "steps": steps, "latex": sp.latex(lim_val)}

            # 5. Factor / Expand / Simplify
            for op_name, fn in [("factor", sp.factor), ("expand", sp.expand), ("simplify", sp.simplify)]:
                m = re.search(rf"\b{op_name}\s+(.+)", low)
                if m:
                    raw_expr = text[m.start(1) :].strip().rstrip("?.")
                    expr = _parse_sympy(raw_expr)
                    out = fn(expr)
                    steps = [
                        f"**Input:** `${sp.latex(expr)}$`",
                        f"**{op_name.title()}ed Result:** `${sp.latex(out)}$` (`{out}`)",
                    ]
                    return {"success": True, "answer": str(out), "steps": steps, "latex": sp.latex(out)}

            # 6. Equations ("solve 2x + 5 = 15", "x^2 - 5x + 6 = 0")
            if "=" in text:
                eq_clean = re.sub(r"^(?:please\s+)?(?:solve|find(?:\s+the)?\s+roots(?:\s+of)?)\s+", "", text, flags=re.IGNORECASE).strip().rstrip("?.")
                lhs_str, rhs_str = eq_clean.split("=", 1)
                lhs = _parse_sympy(lhs_str)
                rhs = _parse_sympy(rhs_str)
                eq = sp.Eq(lhs, rhs)
                free_syms = sorted(eq.free_symbols, key=lambda s: s.name)
                var = free_syms[0] if free_syms else sp.Symbol("x")
                diff_expr = sp.simplify(lhs - rhs)
                sols = sp.solve(eq, var)

                steps = [
                    f"**Equation:** `${sp.latex(lhs)} = {sp.latex(rhs)}$`",
                    f"**Standard Form:** `${sp.latex(diff_expr)} = 0$`",
                ]
                poly = sp.Poly(diff_expr, var) if diff_expr.is_polynomial(var) else None
                if poly and poly.degree() == 2:
                    a, b, c = poly.all_coeffs()
                    disc = sp.simplify(b ** 2 - 4 * a * c)
                    steps.append(f"**Quadratic Coefficients:** $a={a},\\; b={b},\\; c={c}$ with discriminant $\\Delta = b^2 - 4ac = {disc}$")
                    factored = sp.factor(diff_expr)
                    if factored != diff_expr:
                        steps.append(f"**Factored Form:** `${sp.latex(factored)} = 0$`")
                elif poly and poly.degree() == 1:
                    a, b = poly.all_coeffs()
                    steps.append(f"**Isolate ${var}$:** `${a}{var} = {-b}$` → divide by `{a}`")

                sol_strs = [f"{s} (≈ {_format_num(s)})" if not s.is_Integer else str(s) for s in sols]
                steps.append(f"**Solution(s) for ${var}$:** `{', '.join(sol_strs) if sol_strs else 'No algebraic solution'}`")
                return {
                    "success": True,
                    "answer": ", ".join(str(s) for s in sols),
                    "steps": steps,
                    "latex": sp.latex(sols),
                }

            # 7. General Expression / Arithmetic Evaluation ("what is 25*4 + 10?", "sqrt(144)")
            expr_candidate = re.sub(
                r"^(?:please\s+)?(?:calculate|compute|evaluate|solve|what is|what's|whats|find)\s+",
                "",
                text,
                flags=re.IGNORECASE,
            ).strip().rstrip("?.!")
            expr_candidate = expr_candidate.replace("square root of", "sqrt").replace("cube root of", "cbrt")
            expr = _parse_sympy(expr_candidate)
            simplified = sp.simplify(expr)
            numeric = _format_num(simplified)
            steps = [
                f"**Parsed Expression:** `${sp.latex(expr)}$`",
                f"**Exact Value:** `{simplified}`",
            ]
            if str(simplified) != numeric:
                steps.append(f"**Decimal Approximation:** `{numeric}`")
            return {
                "success": True,
                "answer": numeric if str(simplified) == numeric else f"{simplified} (≈ {numeric})",
                "steps": steps,
                "latex": sp.latex(simplified),
            }

        except Exception as exc:
            return {
                "success": False,
                "answer": None,
                "steps": [f"Could not parse expression directly ({exc}). Try standard notation like `2*x + 5 = 15`, `x^2 - 5x + 6 = 0`, `derivative of x^3`, or `25 * 4 + 10`."],
                "latex": "",
            }
