from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import Base, SessionLocal, engine
from app.models.domain import CompetitorProduct, EquivalenceTier, Product, ProductEquivalence, ProductFamily, User, UserRole
from app.seed.catalog_data import PRODUCTS as CATALOG_PRODUCTS


PRODUCTS = [
    {
        "reference": "ER605",
        "name": "ER605",
        "family": ProductFamily.router,
        "category": "Routeurs",
        "description": "Routeur VPN multi-WAN Omada compact.",
        "indicative_price": 59,
        "specs": {"wan_ports": 1, "lan_ports": 4, "sfp_ports": 0, "vpn_throughput_mbps": 41, "multi_wan": True, "rackable": False},
    },
    {
        "reference": "ER7212PC",
        "name": "ER7212PC",
        "family": ProductFamily.router,
        "category": "Routeurs",
        "description": "Routeur VPN, switch PoE et contrôleur Omada intégrés.",
        "indicative_price": 299,
        "specs": {"wan_ports": 2, "lan_ports": 8, "sfp_ports": 2, "vpn_throughput_mbps": 291, "multi_wan": True, "rackable": True, "poe_budget_w": 110},
    },
    {
        "reference": "ER8411",
        "name": "ER8411",
        "family": ProductFamily.router,
        "category": "Routeurs",
        "description": "Routeur VPN Omada 10G hautes performances.",
        "indicative_price": 399,
        "specs": {"wan_ports": 2, "lan_ports": 8, "sfp_plus_ports": 2, "ports_10g": 2, "vpn_throughput_mbps": 4800, "multi_wan": True, "rackable": True},
    },
    {
        "reference": "SG3428MP",
        "name": "SG3428MP",
        "family": ProductFamily.switch,
        "category": "Switches",
        "subcategory": "JetStream L2+ PoE",
        "description": "Switch administrable 24 ports Gigabit PoE+ avec uplinks SFP.",
        "indicative_price": 379,
        "specs": {"ports": 24, "poe": True, "poe_ports": 24, "poe_budget_w": 384, "sfp_ports": 4, "sfp_plus_ports": 0, "ports_10g": 0, "fanless": False, "stackable": False, "layer2": True, "layer3": False, "switching_gbps": 56},
    },
    {
        "reference": "SG3428XMP",
        "name": "SG3428XMP",
        "family": ProductFamily.switch,
        "category": "Switches",
        "subcategory": "JetStream L2+ PoE SFP+",
        "description": "Switch 24 ports PoE+ avec 4 uplinks 10G SFP+.",
        "indicative_price": 549,
        "specs": {"ports": 24, "poe": True, "poe_ports": 24, "poe_budget_w": 384, "sfp_ports": 0, "sfp_plus_ports": 4, "ports_10g": 4, "fanless": False, "stackable": False, "layer2": True, "layer3": False, "switching_gbps": 128},
    },
    {
        "reference": "SG3428XPP-M2",
        "name": "SG3428XPP-M2",
        "family": ProductFamily.switch,
        "category": "Switches",
        "subcategory": "Multi-Gig PoE+ SFP+",
        "description": "Switch 24 ports 2.5G PoE+ avec 4 ports 10G SFP+.",
        "indicative_price": 899,
        "specs": {"ports": 24, "poe": True, "poe_ports": 24, "poe_budget_w": 500, "sfp_ports": 0, "sfp_plus_ports": 4, "ports_10g": 4, "fanless": False, "stackable": False, "layer2": True, "layer3": False, "switching_gbps": 200},
    },
    {
        "reference": "SX6632YF",
        "name": "SX6632YF",
        "family": ProductFamily.switch,
        "category": "Switches",
        "subcategory": "Aggregation 25G",
        "description": "Switch d'agrégation Omada 25G/100G.",
        "indicative_price": 2499,
        "specs": {"ports": 32, "poe": False, "sfp_plus_ports": 0, "ports_10g": 0, "ports_25g": 32, "fanless": False, "stackable": True, "layer2": True, "layer3": True, "switching_gbps": 800},
    },
    {
        "reference": "EAP610",
        "name": "EAP610",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP plafond",
        "description": "Point d'accès WiFi 6 plafond compact.",
        "indicative_price": 99,
        "specs": {"wifi_standard": "WiFi 6", "radios": 2, "max_rate_mbps": 1775, "streams": 4, "network_port": "1G", "poe": True, "poe_plus": False, "mounting": "plafond", "environment": "indoor", "poe_draw_w": 13.5},
    },
    {
        "reference": "EAP650",
        "name": "EAP650",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP plafond",
        "description": "Point d'accès WiFi 6 AX3000 plafond.",
        "indicative_price": 139,
        "specs": {"wifi_standard": "WiFi 6", "radios": 2, "max_rate_mbps": 2976, "streams": 4, "network_port": "1G", "poe": True, "poe_plus": True, "mounting": "plafond", "environment": "indoor", "poe_draw_w": 14.7},
    },
    {
        "reference": "EAP772",
        "name": "EAP772",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP plafond",
        "description": "Point d'accès WiFi 7 plafond avec port 2.5G.",
        "indicative_price": 229,
        "specs": {"wifi_standard": "WiFi 7", "radios": 3, "max_rate_mbps": 9300, "streams": 6, "network_port": "2.5G", "ports": 1, "poe": True, "poe_plus": True, "mounting": "plafond", "environment": "indoor", "poe_draw_w": 24.5},
    },
    {
        "reference": "EAP773",
        "name": "EAP773",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP plafond",
        "description": "Point d'accès WiFi 7 plafond tri-bande avec port 10G.",
        "indicative_price": 289,
        "specs": {"wifi_standard": "WiFi 7", "radios": 3, "max_rate_mbps": 11000, "streams": 6, "network_port": "10G", "ports_10g": 1, "poe": True, "poe_plus": True, "poe_plus_plus": True, "mounting": "plafond", "environment": "indoor", "poe_draw_w": 29.5},
    },
    {
        "reference": "EAP655-Wall",
        "name": "EAP655-Wall",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP Wall",
        "description": "Point d'accès mural WiFi 6 avec ports LAN intégrés.",
        "indicative_price": 129,
        "specs": {"wifi_standard": "WiFi 6", "radios": 2, "max_rate_mbps": 3000, "streams": 4, "network_port": "1G", "poe": True, "poe_plus": True, "mounting": "wall", "environment": "indoor", "poe_draw_w": 15.5},
    },
    {
        "reference": "EAP650-Outdoor",
        "name": "EAP650-Outdoor",
        "family": ProductFamily.access_point,
        "category": "Points d'accès",
        "subcategory": "AP Outdoor",
        "description": "Point d'accès extérieur WiFi 6 Omada.",
        "indicative_price": 189,
        "specs": {"wifi_standard": "WiFi 6", "radios": 2, "max_rate_mbps": 2976, "streams": 4, "network_port": "1G", "poe": True, "poe_plus": True, "mounting": "mur/mât", "environment": "outdoor", "poe_draw_w": 18.5},
    },
    {
        "reference": "OC200",
        "name": "OC200",
        "family": ProductFamily.controller,
        "category": "Contrôleurs",
        "description": "Contrôleur matériel Omada compact.",
        "indicative_price": 89,
        "specs": {"managed_devices": 100, "cloud_free": True, "poe": True},
    },
    {
        "reference": "OC300",
        "name": "OC300",
        "family": ProductFamily.controller,
        "category": "Contrôleurs",
        "description": "Contrôleur matériel Omada rackable.",
        "indicative_price": 189,
        "specs": {"managed_devices": 500, "cloud_free": True, "rackable": True},
    },
    {
        "reference": "TL-SM5310-T",
        "name": "TL-SM5310-T",
        "family": ProductFamily.accessory,
        "category": "Modules",
        "subcategory": "SFP+ cuivre",
        "description": "Module SFP+ RJ45 10G.",
        "indicative_price": 59,
        "specs": {"type": "sfp_plus_rj45", "speed": "10G"},
    },
]

COMPETITORS = [
    {
        "brand": "Cisco",
        "reference": "CBS350-24P",
        "description": "Switch Cisco Business 24 ports PoE.",
        "equivalences": [
            ("TL-SG3428MP", EquivalenceTier.direct, "Même cible PME administrable 24 ports PoE+."),
            ("TL-SG3428XMP", EquivalenceTier.superior, "Ajoute des uplinks 10G SFP+."),
        ],
    },
    {
        "brand": "Ubiquiti",
        "reference": "USW-Pro-24-PoE",
        "description": "Switch UniFi Pro 24 ports PoE.",
        "equivalences": [
            ("TL-SG3428XMP", EquivalenceTier.direct, "Positionnement 24 ports PoE avec uplinks 10G."),
            ("SG3428X-M2", EquivalenceTier.superior, "Ajoute l'accès 2.5G pour AP WiFi 6/7."),
        ],
    },
    {
        "brand": "Aruba",
        "reference": "AP-635",
        "description": "Point d'accès Aruba WiFi 6E.",
        "equivalences": [
            ("EAP773", EquivalenceTier.superior, "Alternative Omada WiFi 7."),
            ("EAP772", EquivalenceTier.economic, "Alternative WiFi 7 2.5G plus économique."),
        ],
    },
]


def upsert_product(db, payload):
    product = db.scalar(select(Product).where(Product.reference == payload["reference"]))
    if product:
        for key, value in payload.items():
            setattr(product, key, value)
        return product
    product = Product(**payload)
    db.add(product)
    return product


def seed_admin(db):
    settings = get_settings()
    user = db.scalar(select(User).where(User.email == settings.first_admin_email))
    if not user:
        db.add(User(email=settings.first_admin_email, password_hash=hash_password(settings.first_admin_password), role=UserRole.admin))


def seed_products(db):
    for payload in CATALOG_PRODUCTS:
        upsert_product(db, payload)
    db.flush()
    catalog_references = {payload["reference"] for payload in CATALOG_PRODUCTS}
    for product in db.scalars(select(Product)):
        if product.reference not in catalog_references:
            product.status = "legacy"
    products = {p.reference: p for p in db.scalars(select(Product))}
    for payload in COMPETITORS:
        competitor = db.scalar(select(CompetitorProduct).where(CompetitorProduct.brand == payload["brand"], CompetitorProduct.reference == payload["reference"]))
        if not competitor:
            competitor = CompetitorProduct(brand=payload["brand"], reference=payload["reference"], description=payload["description"])
            db.add(competitor)
            db.flush()
        existing = db.scalars(select(ProductEquivalence).where(ProductEquivalence.competitor_id == competitor.id)).all()
        for item in existing:
            db.delete(item)
        for reference, tier, rationale in payload["equivalences"]:
            db.add(ProductEquivalence(competitor_id=competitor.id, omada_product_id=products[reference].id, tier=tier, rationale=rationale))


def main():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_admin(db)
        seed_products(db)
        db.commit()


if __name__ == "__main__":
    main()
