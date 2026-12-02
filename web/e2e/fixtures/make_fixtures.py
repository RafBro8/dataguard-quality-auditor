"""Writes the files e2e/dataguard.spec.ts drops into the site.

customers-export.csv is what Excel on Windows saves as "CSV" in Europe and
from many older systems: semicolon-separated, Windows-1252, with exactly ten
planted problems. shop.xlsx is a workbook with two sheets of data (three
planted problems) and one empty sheet that should be skipped.

  python make_fixtures.py .     (needs openpyxl: pip install -e ".[dev]")
"""

import sys
from datetime import date
from pathlib import Path

from openpyxl import Workbook

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)

rows = [
    "Customer ID;Name;Email;Status;Joined;ZIP;Total",
    "C-001;Ana Müller;ana@example.com;Active;01/15/2026;60448;120.00",
    "C-002;Bob Ray;bob@example;Active;02/03/2026;60448-1234;80.50",
    "C-003;Cara Diaz;cara@example.com;active;03/10/2026;60423;45.00",
    "C-003;Dan Wu;dan@example.com;Active;03/11/2026;60462;10.00",
    "C-005;Eve Chen; eve@example.com;Inactive;12/31/2099;60477;-5.00",
    "C-006;Fay Ito;fay@example.com;Active;04/01/2026;60448;60.00",
    "C-006;Fay Ito;fay@example.com;Active;04/01/2026;60448;60.00",
    "C-008;Gus Park;gus@example.com;Inactive;04/02/2026;60451;",
    "C-009;Hal Ng;hal@example.com;Active;04/03/2026;60448;25.00;extra",
    "C-010;Ivy Lee;ivy@example.com;Active;04/04/2026;60448;15.00",
]
(out / "customers-export.csv").write_bytes("\r\n".join(rows).encode("cp1252"))

workbook = Workbook()
products = workbook.active
products.title = "Products"
products.append(["SKU", "Product", "Price", "Stock", "Added"])
for n in range(1, 12):
    products.append([f"P-{n:03}", f"Product {n}", 4.5 + n, n * 3, date(2026, 1, n)])
products.append(["P-012", "Gift card", "free", 5, date(2026, 1, 12)])
products.append(["P-013", "Mug", 9.99, -2, date(2026, 1, 13)])
staff = workbook.create_sheet("Staff")
staff.append(["Name", "Email", "Role"])
staff_rows = [
    ("Ann", "Owner"),
    ("Bob", "Stylist"),
    ("Cy", "stylist"),
    ("Di", "Stylist"),
    ("Ed", "Stylist"),
]
for name, role in staff_rows:
    staff.append([name, f"{name.lower()}@shop.com", role])
workbook.create_sheet("Notes")
workbook.save(out / "shop.xlsx")
print("written to", out)
