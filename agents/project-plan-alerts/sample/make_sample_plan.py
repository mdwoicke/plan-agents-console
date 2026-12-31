"""Makes a made-up project plan export to test the alert script. Every name and task is invented."""
import datetime
import sys

import openpyxl
from openpyxl.styles import Alignment

out = sys.argv[1]
today = datetime.date(2026, 12, 16)
D = lambda n: today + datetime.timedelta(days=n)  # noqa: E731

# (level, task, start offset, end offset, percent, owner, status)
plan = [
    (0, "Ledger Renewal implementation", -60, 120, 0.35, "", "In Progress"),
    (1, "Process design", -60, 30, 0.6, "Dana Whitfield", "In Progress"),
    (2, "Map current invoice process", -60, -30, 1, "Ravi Menon", "Complete"),
    (2, "Agree future invoice process", -28, -5, 0.8, "Ravi Menon", "In Progress"),
    (2, "Sign off process design", -3, 6, 0.2, "Dana Whitfield", "In Progress"),
    (2, "Publish process guide", 7, 30, 0, "Ravi Menon, Lena Fischer", "Not Started"),
    (1, "System setup", -45, 60, 0.4, "Omar Haddad", "In Progress"),
    (2, "Set up supplier records", -45, -12, 0.9, "Priya Nair", "In Progress"),
    (2, "Set up approval limits", -20, -1, 0.5, "Omar Haddad", "In Progress"),
    (2, "Set up payment terms", -10, 0, 0.75, "Priya Nair", "In Progress"),
    (2, "Set up tax codes", -5, 14, None, "Priya Nair", "In Progress"),
    (2, "Set up reporting views", 10, 40, 0, "Omar Haddad", "Not Started"),
    (2, "Set up user roles", -8, 9, 0.3, "", "In Progress"),
    (1, "Data conversion", -40, 50, 0.3, "Tomas Reyes", "In Progress"),
    (2, "Extract open invoices", -40, -20, 1, "Tomas Reyes", "Complete"),
    (2, "Clean supplier data", -25, -8, 0.6, "Mei Tanaka", "In Progress"),
    (2, "Load test invoices", -6, 12, 0.1, "Mei Tanaka", "In Progress"),
    (1, "Interfaces", -30, 70, 0.25, "Tomas Reyes", "In Progress"),
    (2, "Build intake file interface", -30, -2, 0.7, "Jonas Berg", "In Progress"),
    (2, "Build bank payment interface", -14, 20, 0.4, "Jonas Berg; Mei Tanaka", "In Progress"),
    (2, "Build ledger posting job", 0, 25, 0, "Jonas Berg", "Not Started"),
    (2, "Build reject file return", 15, 45, 0, "Jonas Berg", "Not Started"),
    (1, "Testing", 20, 100, 0, "Sofia Almeida", "Not Started"),
    (2, "Write test cases", -4, 18, 0.15, "Sofia Almeida", "In Progress"),
    (2, "Run system test", 20, 60, 0, "Sofia Almeida", "Not Started"),
    (1, "Training", 40, 120, 0, "Lena Fischer", "Not Started"),
    (2, "Prepare training material", -2, None, 0.1, "Lena Fischer", "In Progress"),
]

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Project Plan"
heads = ["Task Name", "Status", "Start", "Finish", "% Complete", "Assigned To", "Comments"]
ws.append(heads)
for i, (level, name, s, e, pct, owner, status) in enumerate(plan, start=2):
    ws.append([name, status, D(s), D(e) if e is not None else None, pct, owner, ""])
    ws.row_dimensions[i].outlineLevel = level
    ws.cell(row=i, column=1).alignment = Alignment(indent=level)
    ws.cell(row=i, column=3).number_format = "mm/dd/yy"
    ws.cell(row=i, column=4).number_format = "mm/dd/yy"
    ws.cell(row=i, column=5).number_format = "0%"
ws2 = wb.create_sheet("Comments")
ws2.append(["Row", "Comment"])
wb.save(out)

roster = openpyxl.Workbook()
rs = roster.active
rs.title = "Roster"
rs.append(["Name", "Email", "Role"])
for name in ["Ravi Menon", "Dana Whitfield", "Omar Haddad", "Priya Nair", "Tomas Reyes", "Mei Tanaka", "Jonas Berg"]:
    rs.append([name, name.lower().replace(" ", ".") + "@example.com", ""])
roster.save(out.replace("plan-export", "team-roster"))
print("made", out)
