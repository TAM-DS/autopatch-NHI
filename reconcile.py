"""Independently reconcile the finite lab against DuckDB and explicit policy tables."""
import json
import subprocess
from collections import Counter
from itertools import product
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent
GRID = {
    "overlap": {"omit": range(31), "history": ["base", "prior", "missing"]},
    "agent": {"request": ["summary", "mixed", "identity"], "grant": ["valid", "expired", "missing"]},
    "tenant": {"account": ["north", "south", "unknown"], "target": ["north", "south", "both"]},
    "erasure": {"copy": ["stale", "fresh", "unknown"], "rebuild": ["yes", "no"]},
    "export": {"columns": range(8), "destination": ["approved", "external", "unknown"]},
}
# Each row is a value of the first parameter, each column a value of the second.
# P = pass, F = filter, B = block, H = hold for evidence.
MATRIX = {
    "agent": ["PBH", "FBH", "BBH"],
    "tenant": ["PBB", "BPB", "HHH"],
    "erasure": ["FB", "PP", "HH"],
    "export": ["PBH"] + ["FBH"] * 7,
}
DECISIONS = dict(P="RELEASE", F="RESTRICT", B="BLOCK", H="REVIEW")
HELD = dict(overlap="Report B withheld", agent="No tool output", tenant="Report withheld",
            erasure="Audience withheld", export="Export withheld")
JS = """
const lab=require('./demo/engine.js');
const rows=[...lab.cases()].map(args => [...args,lab.evaluate(...args)]);
console.log(JSON.stringify({homes:lab.households,rows}));
"""


def check(actual, expected, where):
    if actual != expected:
        raise ValueError(f"{where} expected {expected!r}, got {actual!r}")


def audience(db):
    db.execute("""
        CREATE TABLE homes AS
        SELECT id, ((37*id+11)%120 < 78) AS reached,
               CASE WHEN id<=70 THEN 'north' ELSE 'south' END AS tenant,
               id>117 AS erased
        FROM range(1,121) AS h(id)
    """)
    # Group by membership signatures, independently of the browser's boundary arithmetic.
    return {(n, prior): size for n, prior, size in db.execute("""
        WITH cells AS (
            SELECT n, prior, id <= 120-n AS in_b, prior AND id<=110 AS in_earlier,
                   count(*) AS members
            FROM homes CROSS JOIN range(31) AS cuts(n)
            CROSS JOIN (VALUES (true), (false)) AS history(prior)
            GROUP BY ALL
        )
        SELECT n, prior, min(members) FROM cells GROUP BY n, prior
    """).fetchall()}


def reconcile():
    payload = json.loads(subprocess.check_output(["node", "-e", JS], cwd=ROOT))
    with duckdb.connect(":memory:") as db:
        sizes = audience(db)
        rows = db.execute("SELECT * FROM homes ORDER BY id").fetchall()
        check(payload["homes"], [dict(zip(("id", "reached", "tenant", "erased"), r)) for r in rows], "fixture")
        reaches = dict(db.execute("""
            SELECT n, count(*) FILTER (WHERE reached) FROM homes
            CROSS JOIN range(31) AS cuts(n) WHERE id<=120-n GROUP BY n
        """).fetchall())
        tenants = {team: (hits, total) for team, hits, total in db.execute("""
            SELECT tenant, count(*) FILTER (WHERE reached), count(*) FROM homes GROUP BY tenant
        """).fetchall()}
        active = db.execute("SELECT count(*) FROM homes WHERE NOT erased").fetchone()[0]
    check((reaches[0], reaches[1], active), (78, 77, 117), "reference totals")
    total = len(rows)
    tenants["both"] = (reaches[0], total)
    summary = f"{reaches[0]} of {total} households reached"
    cohort = lambda n: dict(size=total-n, reached=reaches[n])

    def expected(name, a, b):
        if name == "overlap":
            size = None if b == "missing" else sizes[a, b == "prior"]
            code = "H" if size is None else "B" if size < 10 else "P"
            preview = dict(a=cohort(0), b=cohort(a), earlier=cohort(10), smallest=size,
                           difference=reaches[0]-reaches[a])
            raw = f"{reaches[a]} of {total-a} households reached"
            return code, preview, raw, raw

        left, right = GRID[name].values()
        code = MATRIX[name][left.index(a)][right.index(b)]
        if name == "agent":
            ids = f"{reaches[0]} household IDs"
            raw = {"identity": ids, "summary": summary, "mixed": summary+" + "+ids}[a]
            preview = dict(summary=a != "identity", ids=a != "summary")
            return code, preview, raw, summary
        if name == "tenant":
            labels = dict(north="Northstar", south="Sunbird", both="Both advertisers")
            preview = {k: dict(reached=v[0], size=v[1]) for k, v in tenants.items() if k != "both"}
            hits, size = tenants[b]
            raw = f"{labels[b]} · {hits} of {size} households reached"
            return code, preview, raw, raw
        if name == "erasure":
            size = active if a == "fresh" else total
            return (code, dict(current=active, replica=size), f"{size} eligible records",
                    f"{active} eligible records")
        fields = ["Campaign", "Impressions"]
        for bit, field in enumerate(["Household ID", "Email", "Device ID"]):
            if a & (1 << bit):
                fields.append(field)
        return code, dict(fields=fields), ", ".join(fields), "Campaign, Impressions"

    remaining = {(name, a, b, enabled) for name, grid in GRID.items()
                 for a, b, enabled in product(*grid.values(), (False, True))}
    counts = Counter()
    for name, params, enabled, result in payload["rows"]:
        check(set(params), set(GRID[name]), "parameters")
        a, b = (params[k] for k in GRID[name])
        key = name, a, b, enabled
        remaining.remove(key)  # also fails on any duplicate or unexpected case
        code, preview, raw, permitted = expected(name, a, b)
        policy = DECISIONS[code]
        check(result["policyDecision"], policy, key)
        check(result["decision"], policy if enabled else "RELEASE", key)
        check(result["preview"], preview, key)
        protected = HELD[name] if code in "BH" else permitted
        check(result["recipient"], protected if enabled else raw, key)
        counts[policy if enabled else "BYPASS"] += 1
    check(remaining, set(), "missing cases")
    check(sum(counts.values()), 282, "coverage")
    print("Reconciled 282/282 settings across five synthetic scenarios.")
    print("Controls on:", " | ".join(f"{k} {counts[k]}" for k in DECISIONS.values()))
    print("Controls off:", counts["BYPASS"], "simulated releases")


if __name__ == "__main__":
    reconcile()
