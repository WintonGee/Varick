import json
import random
from pathlib import Path

CHART_OF_ACCOUNTS = [
    ("1300", "prepaid", ["Annual cloud hosting – {vendor} ({months}-month contract)", "Prepaid infrastructure – {months}mo"]),
    ("1310", "prepaid", ["Annual software license – {product} (12mo)", "Annual SaaS subscription – {product}", "Annual platform license – {product} (Jan–Dec {year})"]),
    ("1320", "prepaid", ["Annual business insurance – {coverage}", "Annual D&O insurance policy", "General liability insurance – {months}mo"]),
    ("1500", "capitalize", ["Server rack – {model} (${amount:,})", "Network switch – enterprise, ${amount:,}", "Storage array – ${amount:,}"]),
    ("2100", "accrual", ["Utilities – {month} {year} (invoiced late)", "Facilities – {month} service period", "Hosting overage – prior period"]),
    ("2110", "accrual", ["Consulting services – {month} {year} (invoiced {lag}mo late)", "Legal retainer – {month} {year}", "Advisory fees – {month} {year}"]),
    ("5000", "expense", ["Office supplies – Q{q} restock", "Printer toner cartridges (4x)", "Stationery and envelopes", "Branded t-shirts ({n} units)", "Company swag – branded merch ({n} units)"]),
    ("5010", "expense", ["Monthly SaaS subscription – {product}", "Software license – {product} monthly", "Usage-based API access – {product}"]),
    ("5020", "expense", ["AWS EC2 usage – {month}", "Cloud hosting – monthly compute", "GCP infrastructure – {month}", "Azure usage – {month}"]),
    ("5030", "expense", ["Patent filing and prosecution", "Litigation support – {case}", "Regulatory compliance review", "Contract review – {context}", "IP defense – {context}"]),
    ("5040", "expense", ["Strategy consulting – {context}", "Management advisory – Q{q}", "Operational efficiency consulting", "Business analysis – {context}"]),
    ("5050", "expense", ["Digital ad campaign – {channel}", "Sponsored post – {platform}", "Conference sponsorship – {event}", "Ad spend – Q{q} {channel}"]),
    ("5060", "expense", ["Flight + hotel – {city}, {n} nights", "Team offsite travel – {city}", "Client meeting travel", "Meals & entertainment – {context}"]),
    ("5070", "expense", ["Office cleaning – {month}", "HVAC maintenance", "Building repairs – {context}", "Facilities upkeep – Q{q}"]),
    ("5080", "expense", ["Conference registration – {event} ({n} attendees)", "Online course licenses – {product}", "Training workshop – {context}"]),
    ("5090", "expense", ["Monthly internet – {provider}", "Phone plan – {n} lines", "Telecom – {provider} monthly", "SMS API – {month} usage"]),
    ("5100", "expense", ["Business insurance – monthly portion", "Insurance premium – {month}"]),
    ("5110", "expense", ["Laptop – {model} (${amount:,})", "Monitor – {model} ({n}x ${unit:,})", "Keyboard and mouse – {n} sets", "Tablet – {model} (${amount:,})"]),
]

VENDORS = ["Acme Corp", "TechSupply Co", "ProServ Ltd", "CloudBase Inc", "PrintMaster", "OfficeWorld", "LegalEagle LLP", "StratEdge Group"]
PRODUCTS = ["Slack", "Jira", "Figma", "Notion", "GitHub", "Datadog", "Salesforce", "HubSpot"]
CHANNELS = ["Google Ads", "LinkedIn", "Meta", "Twitter/X", "YouTube"]
CITIES = ["New York", "San Francisco", "Chicago", "Austin", "Seattle"]
EVENTS = ["SaaStr Annual", "AWS re:Invent", "Dreamforce", "TechCrunch Disrupt"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
MODELS = ["MacBook Pro 14\"", "Dell XPS 15", "Lenovo ThinkPad X1", "HP EliteBook"]

def fill(template: str) -> str:
    return template.format(
        vendor=random.choice(VENDORS),
        product=random.choice(PRODUCTS),
        model=random.choice(MODELS),
        channel=random.choice(CHANNELS),
        city=random.choice(CITIES),
        event=random.choice(EVENTS),
        month=random.choice(MONTHS),
        months=random.randint(3, 24),
        year=random.choice([2025, 2026]),
        q=random.randint(1, 4),
        n=random.randint(1, 50),
        case=f"Case #{random.randint(1000, 9999)}",
        context=f"Q{random.randint(1,4)} initiative",
        coverage=f"general liability",
        lag=random.randint(1, 3),
        provider=random.choice(["Comcast Business", "Verizon", "AT&T"]),
        amount=random.randint(5000, 50000),
        unit=random.randint(200, 4999),
        platform=random.choice(["LinkedIn", "Meta", "Twitter/X"]),
    )

examples = []
for gl_code, treatment, templates in CHART_OF_ACCOUNTS:
    per_template = max(1, 400 // (len(CHART_OF_ACCOUNTS) * len(templates)))
    for template in templates:
        for _ in range(per_template):
            try:
                description = fill(template)
                amount = random.randint(100, 50000)
                examples.append({
                    "input": {
                        "description": description,
                        "amount": amount,
                        "unit_cost": amount if gl_code in ("1500", "5110") else None,
                        "service_period_start": f"2026-{random.randint(1,12):02d}-01" if treatment == "prepaid" else None,
                        "service_period_end": f"2027-{random.randint(1,12):02d}-01" if treatment == "prepaid" else None,
                        "department": random.choice(["Engineering", "Marketing", "Legal", "Operations", "Finance"]),
                    },
                    "output": {
                        "gl_account": gl_code,
                        "treatment": treatment,
                    }
                })
            except KeyError:
                pass

random.shuffle(examples)
out_path = Path(__file__).parent.parent / "modal" / "training_data.jsonl"
out_path.parent.mkdir(exist_ok=True)

with open(out_path, "w") as f:
    for ex in examples:
        f.write(json.dumps(ex) + "\n")

print(f"Generated {len(examples)} training examples → {out_path}")
