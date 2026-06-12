from collections import Counter
from io import StringIO
from typing import Any

from sqlalchemy import Select, or_, select
from sqlalchemy.orm import Session

from app.models.domain import CompetitorProduct, EquivalenceTier, Product, ProductEquivalence, ProductFamily, Topology
from app.schemas.domain import BomLine, BomResult, PoeLine, PoeResult, ProductSearchParams, TopologyGraph


def apply_product_filters(stmt: Select[tuple[Product]], params: ProductSearchParams) -> Select[tuple[Product]]:
    stmt = stmt.where(Product.status == "active")
    if params.q:
        like = f"%{params.q.lower()}%"
        stmt = stmt.where(or_(Product.reference.ilike(like), Product.name.ilike(like), Product.description.ilike(like)))
    if params.family:
        stmt = stmt.where(Product.family == params.family)
    if params.category:
        stmt = stmt.where(Product.category == params.category)
    if params.subcategory:
        stmt = stmt.where(Product.subcategory == params.subcategory)
    return stmt


def _spec_number(product: Product, *keys: str) -> float:
    for key in keys:
        value = product.specs.get(key)
        if isinstance(value, (int, float)):
            return float(value)
    return 0.0


def _spec_bool(product: Product, key: str) -> bool:
    return bool(product.specs.get(key))


def _matches_specs(product: Product, params: ProductSearchParams) -> bool:
    specs = product.specs
    checks = [
        (params.min_ports is None or _spec_number(product, "ports", "port_count") >= params.min_ports),
        (params.poe is None or bool(specs.get("poe")) is params.poe),
        (params.min_poe_budget is None or _spec_number(product, "poe_budget_w") >= params.min_poe_budget),
        (params.min_sfp is None or _spec_number(product, "sfp_ports") >= params.min_sfp),
        (params.min_sfp_plus is None or _spec_number(product, "sfp_plus_ports") >= params.min_sfp_plus),
        (params.min_10g_ports is None or _spec_number(product, "ports_10g") >= params.min_10g_ports),
        (params.wifi_standard is None or params.wifi_standard.lower() in str(specs.get("wifi_standard", "")).lower()),
        (params.mounting is None or params.mounting.lower() in str(specs.get("mounting", "")).lower()),
        (params.indoor_outdoor is None or specs.get("environment") == params.indoor_outdoor),
        (params.rackable is None or _spec_bool(product, "rackable") is params.rackable),
        (params.fanless is None or _spec_bool(product, "fanless") is params.fanless),
        (params.layer3 is None or _spec_bool(product, "layer3") is params.layer3),
    ]
    return all(checks)


def search_products(db: Session, params: ProductSearchParams) -> list[Product]:
    stmt = apply_product_filters(select(Product), params).order_by(Product.family, Product.reference)
    products = list(db.scalars(stmt))
    return [product for product in products if _matches_specs(product, params)]


def calculate_poe(db: Session, graph: TopologyGraph) -> PoeResult:
    product_ids = [node.product_id for node in graph.nodes if node.product_id]
    products = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(product_ids)))} if product_ids else {}
    counts = Counter(product_ids)

    lines: list[PoeLine] = []
    required = 0.0
    available = 0.0
    for product_id, quantity in counts.items():
        product = products.get(product_id)
        if not product:
            continue
        poe_draw = _spec_number(product, "poe_draw_w", "max_power_w")
        poe_budget = _spec_number(product, "poe_budget_w")
        if poe_draw:
            total = poe_draw * quantity
            required += total
            lines.append(PoeLine(product_id=product.id, reference=product.reference, quantity=quantity, watts_each=poe_draw, watts_total=total))
        if poe_budget:
            available += poe_budget * quantity

    remaining = available - required
    margin = (remaining / available * 100.0) if available else 0.0
    status = "ok" if remaining >= max(50, required * 0.15) else "warning"
    if remaining < 0:
        status = "over_budget"

    recommended = list(
        db.scalars(
            select(Product)
            .where(Product.family == ProductFamily.switch)
            .order_by(Product.reference)
        )
    )
    recommended = [p for p in recommended if _spec_number(p, "poe_budget_w") >= required * 1.2][:5]

    return PoeResult(
        required_watts=round(required, 2),
        available_watts=round(available, 2),
        remaining_watts=round(remaining, 2),
        margin_percent=round(margin, 2),
        status=status,
        lines=lines,
        recommended_switches=recommended,
    )


def generate_bom(db: Session, graph: TopologyGraph, topology_id: int | None = None) -> BomResult:
    product_ids = [node.product_id for node in graph.nodes if node.product_id]
    counts = Counter(product_ids)
    products = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(counts.keys())))} if counts else {}
    lines: list[BomLine] = []
    total_price = 0.0
    has_price = False

    for product_id, quantity in sorted(counts.items()):
        product = products.get(product_id)
        if not product:
            continue
        line_total = product.indicative_price * quantity if product.indicative_price is not None else None
        if line_total is not None:
            total_price += line_total
            has_price = True
        lines.append(
            BomLine(
                product_id=product.id,
                reference=product.reference,
                description=product.description,
                quantity=quantity,
                unit_price=product.indicative_price,
                total_price=line_total,
            )
        )

    return BomResult(topology_id=topology_id, lines=lines, total_price=round(total_price, 2) if has_price else None)


def bom_to_csv(bom: BomResult) -> str:
    output = StringIO()
    output.write("reference,description,quantity,unit_price,total_price\n")
    for line in bom.lines:
        output.write(f"{line.reference},{line.description.replace(',', ' ')},{line.quantity},{line.unit_price or ''},{line.total_price or ''}\n")
    return output.getvalue()


def graph_to_drawio(graph: TopologyGraph, products: dict[int, Product]) -> str:
    cells = [
        '<mxCell id="0"/>',
        '<mxCell id="1" parent="0"/>',
    ]
    for index, node in enumerate(graph.nodes, start=2):
        product = products.get(node.product_id) if node.product_id else None
        label = product.reference if product else node.label
        x = node.x if node.x is not None else 120
        y = node.y if node.y is not None else index * 110
        cells.append(
            f'<mxCell id="{node.id}" value="{label}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eef7ff;strokeColor=#0073c8;" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="180" height="72" as="geometry"/></mxCell>'
        )
    for link in graph.links:
        cells.append(
            f'<mxCell id="{link.id}" value="{link.label or link.type.value}" style="endArrow=classic;html=1;strokeColor=#4b5563;" edge="1" parent="1" source="{link.source}" target="{link.target}">'
            '<mxGeometry relative="1" as="geometry"/></mxCell>'
        )
    body = "".join(cells)
    return f'<mxfile host="Omada Network Designer"><diagram name="Topology"><mxGraphModel><root>{body}</root></mxGraphModel></diagram></mxfile>'


def topology_products(db: Session, topology: Topology) -> dict[int, Product]:
    graph = TopologyGraph.model_validate(topology.graph)
    ids = [node.product_id for node in graph.nodes if node.product_id]
    return {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(ids)))} if ids else {}


def find_equivalences(db: Session, brand: str | None, reference: str) -> list[CompetitorProduct]:
    stmt = select(CompetitorProduct)
    if brand:
        stmt = stmt.where(CompetitorProduct.brand.ilike(f"%{brand}%"))
    stmt = stmt.where(CompetitorProduct.reference.ilike(f"%{reference}%"))
    return list(db.scalars(stmt.order_by(CompetitorProduct.brand, CompetitorProduct.reference)))
